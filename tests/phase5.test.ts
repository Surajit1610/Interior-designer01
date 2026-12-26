import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createMongoClient } from "../lib/db/client";
import { collection } from "../lib/db/collections";
import { initializeDatabase } from "../lib/db/initialize";
import { settingsSchema } from "../lib/db/schemas";
import { saveBudgetPackage } from "../features/budget/admin-write";
import { calculateRange, quoteEstimate } from "../features/budget/pricing";
import { deliverPending, maxEmailAttempts } from "../features/email/delivery";
import { createEnquiry } from "../features/office/leads";
import { changeConsultation, createConsultationRequest } from "../features/office/consultations";
import { defaultConsultationTypes } from "../features/office/model";
import { indiaInput } from "../features/office/time";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

test("estimator applies scope, minimum cost, INR rounding and an upper safety bound", () => {
  const price = { ratePerSqFt: 1500, minimumCost: 200_000, lowerBps: 9000, upperBps: 11500 };
  assert.deepEqual(calculateRange(price, 50, 10000), { low: 180000, high: 230000 });
  assert.deepEqual(calculateRange(price, 1000, 12000), { low: 1620000, high: 2070000 });
  assert.deepEqual(calculateRange({ ratePerSqFt: 1, minimumCost: 0, lowerBps: 5000, upperBps: 15000 }, 1, 10000), { low: 1, high: 2 });
  assert.throws(() => calculateRange(price, 1_000_000, 100000), /outside/);
});

const uri = process.env.FORMA_TEST_MONGODB_URI;
test("stale prices are rejected, receipts use server pricing and email failures preserve business records", {
  skip: uri ? false : "Configure FORMA_TEST_MONGODB_URI for isolated integration tests.",
}, async () => {
  if (!uri) return;
  const client = createMongoClient(uri);
  const db = client.db(`forma_phase5_${randomUUID().replaceAll("-", "")}_test`);
  try {
    await client.connect();
    await initializeDatabase(db);
    const now = new Date();
    await collection(db, "businessSettings").insertOne(settingsSchema.parse({
      _id: "studio", name: "Test Studio", description: "Fictional", consultationTypes: defaultConsultationTypes,
      notificationEmail: "owner@example.test", createdAt: now, updatedAt: now,
    }));
    const inputs = { name: "Essential", slug: "essential", description: "Demo", ratePerSqFt: "1500", minimumCost: "200000",
      lowerBps: "9000", upperBps: "11500", scopeOptions: "design | Design | 10000", active: "on", isDemo: "on" };
    await saveBudgetPackage(db, undefined, form(inputs));
    const packages = collection(db, "budgetPackages");
    const pack = await packages.findOne({ slug: "essential" });
    assert.ok(pack);
    const selection = { packageSlug: "essential", scopeKey: "design", areaSqFt: 1000, propertyType: "Apartment" as const };
    assert.equal((await quoteEstimate(db, selection)).estimate.low, 1350000);
    await assert.rejects(quoteEstimate(db, { ...selection, scopeKey: "unlisted" }), /available scope/);
    await saveBudgetPackage(db, String(pack._id), form({ ...inputs, version: "1", ratePerSqFt: "2000" }));
    await assert.rejects(saveBudgetPackage(db, String(pack._id), form({ ...inputs, version: "1" })), /Pricing has changed/);
    const submissionKey = randomUUID();
    const enquiry = {
      name: "Budget customer", phone: "+919876543210", email: "customer@example.test", location: "Pune",
      propertyType: "Apartment", areaSqFt: "1000", budgetBand: "discuss", timeline: "3 months", contactConsent: "on",
      submissionKey, estimatePackage: "essential", estimateScope: "design", estimateArea: "1000", estimateProperty: "Apartment",
      low: "1", high: "2",
    };
    await assert.rejects(createEnquiry(db, form({ ...enquiry, estimateVersion: "1" }), {}), /Pricing changed/);
    await assert.rejects(createEnquiry(db, form({ ...enquiry, estimateVersion: "2", areaSqFt: "900" }), {}), /area changed/);
    assert.equal(await collection(db, "leads").countDocuments(), 0);
    const reference = await createEnquiry(db, form({ ...enquiry, estimateVersion: "2" }), {});
    await saveBudgetPackage(db, String(pack._id), form({ ...inputs, version: "2", ratePerSqFt: "3000" }));
    assert.equal(await createEnquiry(db, form({ ...enquiry, estimateVersion: "2" }), {}), reference);
    const leads = collection(db, "leads");
    const lead = await leads.findOne({ reference });
    assert.ok(lead?.estimateSnapshot);
    assert.equal(lead.estimateSnapshot.low, 1800000);
    assert.equal(lead.estimateSnapshot.high, 2300000);
    assert.equal(lead.estimateSnapshot.version, 2);
    const outbox = collection(db, "notificationOutbox");
    const ack = await outbox.findOne({ recordId: lead._id, template: "enquiry_acknowledgement" });
    assert.ok(ack);
    assert.equal((await deliverPending(db, undefined, { noticeId: ack._id })).configured, false);
    assert.equal((await outbox.findOne({ _id: ack._id }))?.attempts, 0);
    const first = await deliverPending(db, async (mail) => {
      assert.equal(mail.idempotencyKey, ack.eventKey);
      assert.match(mail.text, new RegExp(reference));
      throw new Error("Private provider response");
    }, { noticeId: ack._id });
    assert.equal(first.failed, 1);
    const failed = await outbox.findOne({ _id: ack._id });
    assert.ok(failed);
    assert.equal(failed.state, "failed");
    assert.doesNotMatch(failed.lastError ?? "", /Private provider response/);
    assert.ok(await leads.findOne({ reference, status: "New" }));

    let sendCount = 0;
    const retryClock = () => new Date(failed.nextAttemptAt.getTime() + 10);
    const send = async ({ idempotencyKey }: { idempotencyKey: string }) => {
      assert.equal(idempotencyKey, ack.eventKey);
      sendCount++;
      return "fake-resend-message-id";
    };
    await Promise.all([
      deliverPending(db, send, { noticeId: ack._id, clock: retryClock }),
      deliverPending(db, send, { noticeId: ack._id, clock: retryClock }),
    ]);
    assert.equal(sendCount, 1);
    assert.equal((await outbox.findOne({ _id: ack._id }))?.state, "sent");

    const future = new Date(Math.ceil((Date.now() + 48 * 3600_000) / 900_000) * 900_000);
    const [date, time] = indiaInput(future).split("T");
    const appointmentRef = await createConsultationRequest(db, form({
      ...enquiry, typeKey: "online", date, time, requirements: "Design consultation", submissionKey: randomUUID(),
    }));
    const appointments = collection(db, "consultations");
    const appointment = await appointments.findOne({ reference: appointmentRef });
    assert.ok(appointment);
    await changeConsultation(db, String(appointment._id), "test-owner", form({ intent: "confirm", version: "1" }));
    const confirmedEmail = await outbox.findOne({ recordId: appointment._id, template: "consultation_confirmed" });
    assert.ok(confirmedEmail);
    assert.equal((await deliverPending(db, async () => { throw Error("Provider unavailable"); }, { noticeId: confirmedEmail._id })).failed, 1);
    assert.equal((await appointments.findOne({ _id: appointment._id }))?.status, "Confirmed");
    assert.equal(await collection(db, "consultationSlots").countDocuments({ consultationId: appointment._id }), 2);
    await changeConsultation(db, String(appointment._id), "test-owner", form({ intent: "cancel", version: "2" }));
    const failedConsultationEmail = await outbox.findOne({ _id: confirmedEmail._id });
    assert.ok(failedConsultationEmail);
    const stale = await deliverPending(db, async () => { assert.fail("Obsolete confirmation must not send."); }, {
      noticeId: confirmedEmail._id, clock: () => new Date(failedConsultationEmail.nextAttemptAt.getTime() + 10),
    });
    assert.equal(stale.skipped, 1);
    assert.equal((await outbox.findOne({ _id: confirmedEmail._id }))?.attempts, maxEmailAttempts);
  } finally {
    try { await db.dropDatabase(); } finally { await client.close(); }
  }
});
