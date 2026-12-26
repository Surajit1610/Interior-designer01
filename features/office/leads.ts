import { randomUUID } from "node:crypto";
import { ObjectId, type ClientSession, type Db } from "mongodb";
import { collection } from "../../lib/db/collections";
import { leadActivitySchema, leadSchema } from "../../lib/db/schemas";
import { duplicateKey, enforcePublicLimit, fingerprint, replay } from "./idempotency";
import { field, leadStatusInput, noteInput, OfficeError, parseIndiaTime, parseLead, recordId } from "./input";
import { ownerEmail, queueNotice } from "./notifications";
import { attachedEstimateInput, quoteEstimate } from "../budget/pricing";

async function servicesForLead(db: Db, session: ClientSession, slugs: string[], publicOnly: boolean) {
  if (!slugs.length) return [];
  const rows = await collection(db, "services").find({ slug: { $in: slugs }, ...(publicOnly ? { active: true } : {}) },
    { session, projection: { _id: 1, name: 1 } }).limit(20).toArray();
  if (rows.length !== slugs.length) throw new OfficeError("One or more selected services are no longer available.");
  return rows.map(({ _id, name }) => ({ serviceId: _id, name }));
}

export async function createEnquiry(db: Db, form: FormData, options: { actorUserId?: string; requester?: string }) {
  const isPublic = !options.actorUserId;
  const { serviceSlugs, ...fields } = parseLead(form, isPublic);
  const estimated = isPublic ? attachedEstimateInput(form, fields) : undefined;
  const digest = fingerprint({ ...fields, serviceSlugs, estimated });
  const prior = await replay(db, "leads", fields.submissionKey, digest);
  if (prior) return prior;
  if (isPublic) await enforcePublicLimit(db, "enquiry", options.requester ?? "shared", fields.phone);

  const reference = "ENQ-" + randomUUID().toUpperCase();
  try {
    await db.client.withSession((session) => session.withTransaction(async () => {
      const now = new Date();
      const services = await servicesForLead(db, session, serviceSlugs, isPublic);
      const estimateSnapshot = estimated
        ? (await quoteEstimate(db, estimated.selection, session, estimated.version)).snapshot : undefined;
      const lead = leadSchema.parse({
        ...fields, services, reference, estimateSnapshot, status: "New", source: isPublic ? "website" : "manual",
        consentAt: fields.contactConsent ? now : undefined,
        requestFingerprint: fields.submissionKey ? digest : undefined, createdAt: now, updatedAt: now,
      });
      const { insertedId } = await collection(db, "leads").insertOne(lead, { session, ignoreUndefined: true });
      const activity = leadActivitySchema.parse({ leadId: insertedId, kind: "create", actorUserId: options.actorUserId, createdAt: now });
      await collection(db, "leadActivities").insertOne(activity, { session, ignoreUndefined: true });
      if (isPublic) {
        const contact = { id: insertedId, name: lead.name, reference };
        await queueNotice(db, session, { contact, recipient: await ownerEmail(db, session),
          now, recordType: "lead", template: "enquiry_owner" });
        await queueNotice(db, session, { contact, recipient: lead.email, now, recordType: "lead", template: "enquiry_acknowledgement" });
      }
    }));
  } catch (error) {
    if (duplicateKey(error)) {
      const repeated = await replay(db, "leads", fields.submissionKey, digest);
      if (repeated) return repeated;
    }
    throw error;
  }
  return reference;
}

export async function changeLead(db: Db, id: string, actorUserId: string, form: FormData) {
  const leadId = new ObjectId(recordId.parse(id));
  const intent = field(form, "intent");
  await db.client.withSession((session) => session.withTransaction(async () => {
    const leads = collection(db, "leads");
    const lead = await leads.findOne({ _id: leadId }, { session });
    if (!lead) throw new OfficeError("Lead not found.");
    if (lead.archivedAt) throw new OfficeError("This lead has been archived.");
    const now = new Date();
    const activity = { leadId, actorUserId, createdAt: now };
    const events = collection(db, "leadActivities");
    if (intent === "note") {
      const note = noteInput.parse(field(form, "note"));
      await events.insertOne(leadActivitySchema.parse({ ...activity, kind: "note", note }), { session });
      return;
    }
    if (intent === "status") {
      const status = leadStatusInput.parse(field(form, "status"));
      if (status === lead.status) return;
      await leads.updateOne({ _id: leadId }, { $set: { status, updatedAt: now } }, { session });
      await events.insertOne(leadActivitySchema.parse({
        ...activity, kind: "status_change", fromStatus: lead.status, toStatus: status,
      }), { session });
      return;
    }
    if (intent === "follow-up") {
      const value = field(form, "followUpAt");
      const date = value ? parseIndiaTime(value) : undefined;
      if (date?.getTime() === lead.followUpAt?.getTime()) return;
      await leads.updateOne({ _id: leadId }, date
        ? { $set: { followUpAt: date, updatedAt: now } }
        : { $set: { updatedAt: now }, $unset: { followUpAt: "" } }, { session });
      await events.insertOne(leadActivitySchema.parse({
        ...activity, kind: "follow_up", previousFollowUpAt: lead.followUpAt, nextFollowUpAt: date,
      }), { session, ignoreUndefined: true });
      return;
    }
    if (intent === "archive") {
      await leads.updateOne({ _id: leadId }, { $set: { archivedAt: now, updatedAt: now } }, { session });
      await events.insertOne(leadActivitySchema.parse({ ...activity, kind: "archive" }), { session });
      return;
    }
    if (intent !== "edit") throw new OfficeError("Choose a lead operation.");
    if (field(form, "revision") !== lead.updatedAt.toISOString()) throw new OfficeError("This lead has changed. Reload it before saving.");
    const { name, phone, email, propertyType, location, areaSqFt, serviceSlugs, budgetBand, timeline, requirements, contactConsent } = parseLead(form, false);
    const services = await servicesForLead(db, session, serviceSlugs, false);
    const manual = lead.source === "manual";
    const { _id, ...previous } = lead;
    const next = leadSchema.parse({
      ...previous, name, phone, email, propertyType, location, areaSqFt, services, budgetBand, timeline, requirements, updatedAt: now,
      contactConsent: manual ? contactConsent : lead.contactConsent,
      consentAt: manual ? (contactConsent ? lead.consentAt ?? now : undefined) : lead.consentAt,
    });
    await leads.replaceOne({ _id }, next, { session, ignoreUndefined: true });
    await events.insertOne(leadActivitySchema.parse({ ...activity, kind: "edit" }), { session });
  }));
}
