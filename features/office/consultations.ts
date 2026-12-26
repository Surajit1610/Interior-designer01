import { randomUUID } from "node:crypto";
import { ObjectId, type ClientSession, type Db } from "mongodb";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { consultationActivitySchema, consultationSchema } from "../../lib/db/schemas";
import { slotMinutes } from "../../lib/db/shared";
import { duplicateKey, enforcePublicLimit, fingerprint, replay } from "./idempotency";
import { checkRequestedSlot, field, noteInput, OfficeError, parseConsultation, parseIndiaTime, recordId } from "./input";
import { ownerEmail, queueNotice } from "./notifications";
import { consultationTypes, leadReference } from "./read";

async function findMatchingLead(db: Db, session: ClientSession, phone: string, email?: string) {
  const matches = await collection(db, "leads").find({
    archivedAt: { $exists: false },
    $or: [{ phone }, ...(email ? [{ email }] : [])],
  }, { session, projection: { _id: 1, phone: 1, email: 1 } }).limit(2).toArray();
  const lead = matches[0];
  return matches.length === 1 && lead.phone === phone && (!email || !lead.email || lead.email === email) ? lead._id : undefined;
}

export async function createConsultationRequest(db: Db, form: FormData, requester = "shared") {
  const fields = parseConsultation(form);
  const digest = fingerprint(fields);
  const prior = await replay(db, "consultations", fields.submissionKey, digest);
  if (prior) return prior;
  checkRequestedSlot(fields.requestedStartAt);
  await enforcePublicLimit(db, "consultation", requester, fields.phone);
  const type = (await consultationTypes(db)).find((option) => option.active && option.key === fields.typeKey);
  if (!type) throw new OfficeError("Choose an available consultation type.");
  const reference = "CON-" + randomUUID().toUpperCase();

  try {
    await db.client.withSession((session) => session.withTransaction(async () => {
      const now = new Date();
      const leadId = await findMatchingLead(db, session, fields.phone, fields.email);
      const appointment = consultationSchema.parse({
        ...fields, leadId, reference, typeLabel: type.label, durationMinutes: type.durationMinutes,
        requestFingerprint: digest, createdAt: now, updatedAt: now,
      });
      const { insertedId } = await collection(db, "consultations").insertOne(appointment, { session, ignoreUndefined: true });
      await collection(db, "consultationActivities").insertOne(consultationActivitySchema.parse({
        consultationId: insertedId, createdAt: now, kind: "request", after: { status: "Pending" },
      }), { session });
      await queueNotice(db, session, {
        contact: { id: insertedId, name: appointment.name, reference }, recipient: await ownerEmail(db, session),
        recordType: "consultation", template: "consultation_owner", now, scheduledAt: appointment.requestedStartAt,
      });
    }));
  } catch (error) {
    if (duplicateKey(error)) {
      const repeated = await replay(db, "consultations", fields.submissionKey, digest);
      if (repeated) return repeated;
    }
    throw error;
  }
  return reference;
}

const transitions = {
  confirm: ["Pending"], reschedule: ["Confirmed", "Rescheduled"],
  complete: ["Confirmed", "Rescheduled"], cancel: ["Pending", "Confirmed", "Rescheduled"],
} as const;
const outcomes = { confirm: "Confirmed", reschedule: "Rescheduled", complete: "Completed", cancel: "Cancelled" } as const;
const templates = { confirm: "consultation_confirmed", reschedule: "consultation_rescheduled", cancel: "consultation_cancelled" } as const;

type Appointment = BusinessDocument<"consultations">;
function snapshot(appointment: Appointment) {
  return { status: appointment.status, startAt: appointment.confirmedStartAt, endAt: appointment.confirmedEndAt };
}

export async function changeConsultation(db: Db, id: string, actorUserId: string, form: FormData) {
  const consultationId = new ObjectId(recordId.parse(id));
  const intent = field(form, "intent");
  const types = intent === "confirm" || intent === "reschedule" ? await consultationTypes(db) : [];
  try {
    await db.client.withSession((session) => session.withTransaction(async () => {
      const appointments = collection(db, "consultations");
      const row = await appointments.findOne({ _id: consultationId }, { session });
      if (!row) throw new OfficeError("Consultation not found.");
      const now = new Date();
      const events = collection(db, "consultationActivities");
      const event = { consultationId, actorUserId, createdAt: now };
      if (intent === "note") {
        await events.insertOne(consultationActivitySchema.parse({ ...event, kind: "note", note: noteInput.parse(field(form, "note")) }), { session });
        return;
      }
      if (intent === "link") {
        const reference = leadReference(form);
        const lead = reference ? await collection(db, "leads").findOne({ reference, archivedAt: { $exists: false } }, { session }) : null;
        if (reference && !lead) throw new OfficeError("No active lead has that reference.");
        if (String(lead?._id ?? "") === String(row.leadId ?? "")) return;
        await appointments.updateOne({ _id: consultationId }, lead
          ? { $set: { leadId: lead._id, updatedAt: now } }
          : { $set: { updatedAt: now }, $unset: { leadId: "" } }, { session });
        await events.insertOne(consultationActivitySchema.parse({ ...event, kind: "link",
          note: lead ? `Linked to ${lead.reference}.` : "Lead link removed." }), { session });
        return;
      }
      if (intent !== "confirm" && intent !== "reschedule" && intent !== "complete" && intent !== "cancel") {
        throw new OfficeError("Choose a consultation operation.");
      }
      if (!(transitions[intent] as readonly Appointment["status"][]).includes(row.status)) {
        throw new OfficeError("That action is unavailable for the current consultation status.");
      }
      if (field(form, "version") !== String(row.version)) throw new OfficeError("This consultation has changed. Reload it before scheduling.");
      const slots = collection(db, "consultationSlots");
      let start = row.confirmedStartAt;
      let end = row.confirmedEndAt;
      if (intent === "confirm" || intent === "reschedule") {
        const requested = field(form, "startAt");
        start = requested ? parseIndiaTime(requested) : row.requestedStartAt;
        checkRequestedSlot(start, now);
        const duration = row.durationMinutes ?? types.find((type) => type.key === row.typeKey)?.durationMinutes ?? 30;
        end = new Date(start.getTime() + duration * 60_000);
        await slots.deleteMany({ consultationId }, { session });
        const entries = [];
        for (let timestamp = start.getTime(); timestamp < end.getTime(); timestamp += slotMinutes * 60_000) {
          entries.push({ consultationId, calendarId: "studio", slotStartAt: new Date(timestamp), createdAt: now });
        }
        await slots.insertMany(entries, { session });
      }
      if (intent === "cancel") await slots.deleteMany({ consultationId }, { session });
      const { _id, ...previous } = row;
      const next = consultationSchema.parse({
        ...previous, confirmedStartAt: start, confirmedEndAt: end, status: outcomes[intent], version: row.version + 1, updatedAt: now,
      });
      await appointments.replaceOne({ _id }, next, { session, ignoreUndefined: true });
      await events.insertOne(consultationActivitySchema.parse({
        ...event, kind: intent, before: snapshot(row), after: snapshot(next),
      }), { session, ignoreUndefined: true });
      if (intent !== "complete") await queueNotice(db, session, {
        contact: { id: consultationId, name: row.name, reference: row.reference }, recipient: row.email, recordType: "consultation",
        template: templates[intent], now, scheduledAt: start, version: next.version,
      });
    }));
  } catch (error) {
    if (duplicateKey(error)) throw new OfficeError("That time overlaps a confirmed consultation. Choose another slot.");
    throw error;
  }
}
