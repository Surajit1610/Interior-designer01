import type { ClientSession, Db, ObjectId } from "mongodb";
import { z } from "zod";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { outboxSchema } from "../../lib/db/schemas";

type Outbox = BusinessDocument<"notificationOutbox">;
type Contact = { id: ObjectId; name: string; reference: string; email?: string };

export async function ownerEmail(db: Db, session: ClientSession) {
  if (process.env.FORMA_ADMIN_MODE === "read-only-demo") return undefined;
  const settings = await collection(db, "businessSettings").findOne({ _id: "studio" }, { session, projection: { notificationEmail: 1 } });
  const parsed = z.email().safeParse(settings?.notificationEmail ?? process.env.BUSINESS_NOTIFICATION_EMAIL);
  return parsed.success ? parsed.data : undefined;
}

export async function queueNotice(db: Db, session: ClientSession, input: {
  contact: Contact; recipient?: string; template: Outbox["template"]; recordType: Outbox["recordType"];
  now: Date; version?: number; scheduledAt?: Date;
}) {
  const { contact, recipient, template, recordType, now, version, scheduledAt } = input;
  if (!recipient || process.env.FORMA_ADMIN_MODE === "read-only-demo") return;
  const eventKey = `${template}:${contact.id}:${version ?? 1}`;
  const item = outboxSchema.parse({
    eventKey, template, recordType, recordId: contact.id, recipient,
    payload: { reference: contact.reference, displayName: contact.name, scheduledAt },
    nextAttemptAt: now, createdAt: now, updatedAt: now,
  });
  await collection(db, "notificationOutbox").updateOne(
    { eventKey }, { $setOnInsert: item }, { session, upsert: true, ignoreUndefined: true },
  );
}
