import { randomUUID } from "node:crypto";
import type { Db, ObjectId } from "mongodb";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { formatIndia } from "../office/time";

type Notice = BusinessDocument<"notificationOutbox">;
type Mail = { to: string; subject: string; text: string; idempotencyKey: string };
export type SendMail = (mail: Mail) => Promise<string>;
export const maxEmailAttempts = 5;
const leaseMs = 60_000;
const retryWindowMs = 23 * 60 * 60_000;
const retentionMs = 30 * 86400_000;

export function noticeMessage(notice: Notice): Mail {
  const { reference, displayName, scheduledAt } = notice.payload;
  const when = scheduledAt ? formatIndia(scheduledAt) : "Contact the studio for details";
  const content = {
    enquiry_owner: [`New project enquiry ${reference}`, `${displayName} submitted an enquiry. Open the admin lead list and search for ${reference}.`],
    enquiry_acknowledgement: [`We received your enquiry ${reference}`, `Hello ${displayName},\n\nFORMA Studio received your project enquiry. Your reference is ${reference}. We’ll be in touch about your project.`],
    consultation_owner: [`New consultation request ${reference}`, `${displayName} requested a consultation for ${when}. Review request ${reference} in the admin consultation list.`],
    consultation_confirmed: [`Consultation confirmed ${reference}`, `Hello ${displayName},\n\nYour FORMA Studio consultation is confirmed for ${when}. Your reference is ${reference}.`],
    consultation_rescheduled: [`Consultation rescheduled ${reference}`, `Hello ${displayName},\n\nYour FORMA Studio consultation has moved to ${when}. Your reference is ${reference}.`],
    consultation_cancelled: [`Consultation cancelled ${reference}`, `Hello ${displayName},\n\nYour FORMA Studio consultation (${reference}) was cancelled. You can request a new time through the website.`],
  } as const;
  const [subject, text] = content[notice.template];
  return { to: notice.recipient, subject, text, idempotencyKey: notice.eventKey };
}

type DeliveryOptions = { recordId?: ObjectId; noticeId?: ObjectId; limit?: number; clock?: () => Date };

export async function deliverPending(db: Db, send: SendMail | undefined, options: DeliveryOptions = {}) {
  const totals = { sent: 0, failed: 0, skipped: 0, configured: !!send };
  if (!send || process.env.FORMA_ADMIN_MODE === "read-only-demo") return totals;
  const outbox = collection(db, "notificationOutbox");
  const clock = options.clock ?? (() => new Date());
  const filter = {
    ...(options.noticeId ? { _id: options.noticeId } : {}),
    ...(options.recordId ? { recordId: options.recordId } : {}),
  };
  const limit = Math.min(25, Math.max(1, options.limit ?? 10));
  const sweepAt = clock();
  const expiredFilter = {
    ...filter, purgeAt: { $exists: false },
    state: { $in: ["pending", "failed", "sending"] as Notice["state"][] },
    $and: [
      { $or: [{ state: { $ne: "sending" as const } }, { claimedUntil: { $lte: sweepAt } }] },
      { $or: [{ firstAttemptAt: { $lte: new Date(sweepAt.getTime() - retryWindowMs) } }, { attempts: { $gte: maxEmailAttempts } }] },
    ],
  };
  const expired = await outbox.find(expiredFilter, { projection: { _id: 1 } }).limit(limit).toArray();
  if (expired.length) await outbox.updateMany(
    { ...expiredFilter, _id: { $in: expired.map(({ _id }) => _id) } },
    {
      $set: { state: "failed", lastError: "The retry limit or retry window ended.", updatedAt: sweepAt, purgeAt: new Date(sweepAt.getTime() + retentionMs) },
      $unset: { claimedUntil: "", claimToken: "" },
    },
  );
  for (let i = 0; i < limit; i++) {
    const now = clock();
    const claimToken = randomUUID();
    const claimed = await outbox.findOneAndUpdate({
      ...filter,
      attempts: { $lt: maxEmailAttempts },
      $and: [
        { $or: [{ state: { $in: ["pending", "failed"] }, nextAttemptAt: { $lte: now } }, { state: "sending", claimedUntil: { $lte: now } }] },
        { $or: [{ firstAttemptAt: { $exists: false } }, { firstAttemptAt: { $gt: new Date(now.getTime() - retryWindowMs) } }] },
      ],
    }, [
      { $set: {
        state: "sending", updatedAt: now, claimToken, claimedUntil: new Date(now.getTime() + leaseMs),
        firstAttemptAt: { $ifNull: ["$firstAttemptAt", now] }, attempts: { $add: ["$attempts", 1] },
      } },
    ], { sort: { nextAttemptAt: 1, _id: 1 }, returnDocument: "after" });
    if (!claimed) break;
    const claim = { _id: claimed._id, claimToken, state: "sending" as const };
    const release = { claimedUntil: "" as const, claimToken: "" as const };
    const scheduleNotice = claimed.recordType === "consultation"
      && ["consultation_confirmed", "consultation_rescheduled", "consultation_cancelled"].includes(claimed.template);
    if (scheduleNotice) {
      const appointment = await collection(db, "consultations").findOne({ _id: claimed.recordId }, { projection: { version: 1 } });
      const version = Number(claimed.eventKey.split(":").at(-1));
      if (appointment?.version !== version) {
        await outbox.updateOne(claim, {
          $set: { state: "failed", attempts: maxEmailAttempts, lastError: "Superseded by a later appointment change.", updatedAt: now, purgeAt: new Date(now.getTime() + retentionMs) },
          $unset: release,
        });
        totals.skipped++;
        continue;
      }
    }

    let providerMessageId: string;
    try {
      providerMessageId = await send(noticeMessage(claimed));
    } catch {
      const failedAt = clock();
      const exhausted = claimed.attempts >= maxEmailAttempts;
      await outbox.updateOne(claim, {
        $set: {
          state: "failed", updatedAt: failedAt, lastError: "The email provider did not confirm delivery.",
          nextAttemptAt: new Date(failedAt.getTime() + 60_000 * 2 ** (claimed.attempts - 1)),
          ...(exhausted ? { purgeAt: new Date(failedAt.getTime() + retentionMs) } : {}),
        }, $unset: release,
      });
      totals.failed++;
      continue;
    }
    const sentAt = clock();
    await outbox.updateOne(claim, {
      $set: { state: "sent", providerMessageId, updatedAt: sentAt, purgeAt: new Date(sentAt.getTime() + retentionMs) },
      $unset: { ...release, lastError: "" },
    });
    totals.sent++;
  }
  return totals;
}
