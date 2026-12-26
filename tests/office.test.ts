import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createMongoClient } from "../lib/db/client";
import { collection } from "../lib/db/collections";
import { initializeDatabase } from "../lib/db/initialize";
import { settingsSchema } from "../lib/db/schemas";
import { changeConsultation, createConsultationRequest } from "../features/office/consultations";
import { parseIndiaTime, parseLead } from "../features/office/input";
import { changeLead, createEnquiry } from "../features/office/leads";
import { enforcePublicLimit } from "../features/office/idempotency";
import { defaultConsultationTypes } from "../features/office/model";
import { listConsultations, listLeads, officeFilters } from "../features/office/read";
import { indiaInput } from "../features/office/time";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const contact = { name: "Fictional test customer", phone: "98765 43210", email: "customer@example.test", location: "Pune" };
const leadFields = { ...contact, propertyType: "Apartment", areaSqFt: "900", budgetBand: "under-46-lakh", timeline: "3 months" };

test("office validation normalizes Indian numbers and converts IST date input to UTC", () => {
  const lead = parseLead(form({ ...leadFields, contactConsent: "on", submissionKey: randomUUID() }), true);
  assert.equal(lead.phone, "+919876543210");
  assert.throws(() => parseLead(form({ ...leadFields, submissionKey: randomUUID() }), true), /contact you/);
  assert.equal(parseIndiaTime("2028-01-05T10:00").toISOString(), "2028-01-05T04:30:00.000Z");
  assert.throws(() => parseIndiaTime("2028-02-31T10:00"));
});

const uri = process.env.FORMA_TEST_MONGODB_URI;
test("enquiry retries, lead history, linked consultation requests and collision-safe scheduling", {
  skip: uri ? false : "Configure FORMA_TEST_MONGODB_URI for isolated integration tests.",
}, async () => {
  if (!uri) return;
  const client = createMongoClient(uri);
  const db = client.db(`forma_office_${randomUUID().replaceAll("-", "")}_test`);
  try {
    await client.connect();
    await initializeDatabase(db);
    const now = new Date();
    await collection(db, "businessSettings").insertOne(settingsSchema.parse({
      _id: "studio", name: "Test Studio", description: "Fictional", consultationTypes: defaultConsultationTypes,
      notificationEmail: "owner@example.test", createdAt: now, updatedAt: now,
    }));
    const submissionKey = randomUUID();
    const enquiry = form({ ...leadFields, contactConsent: "on", submissionKey, utm_source: "launch" });
    const [reference, repeated] = await Promise.all([
      createEnquiry(db, enquiry, { requester: "office-test" }),
      createEnquiry(db, enquiry, { requester: "office-test" }),
    ]);
    assert.equal(reference, repeated);
    assert.equal(await collection(db, "leads").countDocuments(), 1);
    assert.equal(await collection(db, "notificationOutbox").countDocuments({ recordType: "lead" }), 2);
    await assert.rejects(createEnquiry(db, form({ ...leadFields, contactConsent: "on", submissionKey, name: "Changed request" }), {}), /already used/);

    const lead = await collection(db, "leads").findOne({ reference });
    assert.ok(lead);
    assert.equal(lead.status, "New");
    assert.equal(lead.attribution?.source, "launch");
    const leadId = String(lead._id);
    const future = new Date(Math.ceil((Date.now() + 48 * 3600_000) / 900_000) * 900_000);
    await changeLead(db, leadId, "test-admin", form({ intent: "status", status: "Qualified" }));
    await changeLead(db, leadId, "test-admin", form({ intent: "note", note: "Internal project context" }));
    await changeLead(db, leadId, "test-admin", form({ intent: "follow-up", followUpAt: indiaInput(future) }));
    const updatedLead = await collection(db, "leads").findOne({ _id: lead._id });
    assert.ok(updatedLead);
    await changeLead(db, leadId, "test-admin", form({ ...leadFields, name: "Edited customer", intent: "edit", revision: updatedLead.updatedAt.toISOString() }));
    const matching = await listLeads(db, officeFilters({ q: "Edited", status: "Qualified" }));
    assert.equal(matching.items[0]?.followUpAt?.toISOString(), future.toISOString());
    assert.equal(await collection(db, "leadActivities").countDocuments({ leadId: lead._id }), 5);
    assert.equal((await listLeads(db, officeFilters({ q: ".*" }))).items.length, 0);

    const [date, time] = indiaInput(future).split("T");
    const request = (key: string, phone = contact.phone, email = contact.email) => form({
      ...contact, phone, email, date, time, typeKey: "online", requirements: "Kitchen consultation", submissionKey: key,
    });
    const key = randomUUID();
    const firstRef = await createConsultationRequest(db, request(key));
    assert.equal(await createConsultationRequest(db, request(key)), firstRef);
    const secondRef = await createConsultationRequest(db, request(randomUUID(), "99876 54321", "other@example.test"));
    const appointments = collection(db, "consultations");
    const [first, second] = await Promise.all([appointments.findOne({ reference: firstRef }), appointments.findOne({ reference: secondRef })]);
    assert.ok(first && second);
    assert.equal(String(first.leadId), leadId);
    assert.equal(second.leadId, undefined);
    assert.equal(await collection(db, "leads").countDocuments(), 1);
    const schedule = (intent: string, version: number, start = future) => form({ intent, version: String(version), startAt: indiaInput(start) });
    const results = await Promise.allSettled([first, second].map(({ _id, version }) => changeConsultation(db, String(_id), "test-admin", schedule("confirm", version))));
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const failed = results.find((result) => result.status === "rejected");
    assert.ok(failed && /overlaps/.test(String(failed.reason)));
    const winner = await appointments.findOne({ status: "Confirmed" });
    const waiting = await appointments.findOne({ status: "Pending" });
    assert.ok(winner && waiting);
    await changeConsultation(db, String(winner._id), "test-admin", schedule("reschedule", winner.version, new Date(future.getTime() + 3600_000)));
    await changeConsultation(db, String(waiting._id), "test-admin", schedule("confirm", waiting.version));
    await changeConsultation(db, String(waiting._id), "test-admin", form({ intent: "link", leadReference: reference }));
    await changeConsultation(db, String(waiting._id), "test-admin", form({ intent: "note", note: "Private preparation" }));
    const confirmed = await appointments.findOne({ _id: waiting._id });
    assert.ok(confirmed);
    assert.equal(String(confirmed.leadId), leadId);
    await changeConsultation(db, String(waiting._id), "test-admin", schedule("cancel", confirmed.version));
    assert.equal(await collection(db, "consultationSlots").countDocuments({ consultationId: waiting._id }), 0);
    const rescheduled = await appointments.findOne({ _id: winner._id });
    assert.ok(rescheduled);
    await changeConsultation(db, String(winner._id), "test-admin", schedule("complete", rescheduled.version));
    assert.equal((await listConsultations(db, officeFilters({ status: "Completed", from: date, to: date }))).items.length, 1);
    assert.equal(await collection(db, "consultationActivities").countDocuments({ consultationId: waiting._id }), waiting.leadId ? 4 : 5);
    assert.equal(await collection(db, "notificationOutbox").countDocuments({ template: "consultation_rescheduled" }), 1);
    await changeLead(db, leadId, "test-admin", form({ intent: "archive" }));
    assert.equal((await listLeads(db, officeFilters({}))).items.length, 0);
    assert.equal((await listLeads(db, officeFilters({ archived: "1" }))).items.length, 1);
    for (let attempt = 0; attempt < 6; attempt++) {
      await enforcePublicLimit(db, "enquiry", "limit-test", "+919999999999");
    }
    await assert.rejects(enforcePublicLimit(db, "enquiry", "limit-test", "+919999999999"), /Too many requests/);
  } finally {
    try { await db.dropDatabase(); } finally { await client.close(); }
  }
});
