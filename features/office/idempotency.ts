import { createHash } from "node:crypto";
import { MongoServerError, type Db } from "mongodb";
import { collection } from "../../lib/db/collections";
import { OfficeError } from "./input";

export function fingerprint(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function duplicateKey(error: unknown) {
  return error instanceof MongoServerError && error.code === 11000;
}
export async function replay(db: Db, name: "leads" | "consultations", key: string | undefined, digest: string) {
  if (!key) return undefined;
  const record = await collection(db, name).findOne({ submissionKey: key }, { projection: { reference: 1, requestFingerprint: 1 } });
  if (!record) return undefined;
  if (record.requestFingerprint !== digest) throw new OfficeError("This submission was already used. Start a new request to send different details.");
  return record.reference;
}

export async function enforceRequestLimits(db: Db, kind: string, entries: readonly (readonly [string, string, number])[]) {
  const windowMs = 10 * 60_000;
  const window = Math.floor(Date.now() / windowMs);
  const buckets = collection(db, "rateLimitBuckets");
  for (const [scope, key, limit] of entries) {
    const _id = `${kind}:${scope}:${fingerprint(key)}:${window}`;
    const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 2) * windowMs) } };
    try {
      const result = await buckets.findOneAndUpdate({ _id }, update, { upsert: true, returnDocument: "after" });
      if (!result || result.count > limit) throw new OfficeError("Too many requests. Try again in a few minutes.");
    } catch (error) {
      if (!duplicateKey(error)) throw error;
      const result = await buckets.findOneAndUpdate({ _id }, { $inc: { count: 1 } }, { returnDocument: "after" });
      if (!result || result.count > limit) throw new OfficeError("Too many requests. Try again in a few minutes.");
    }
  }
}

export function enforcePublicLimit(db: Db, kind: "enquiry" | "consultation", requester: string, phone: string) {
  return enforceRequestLimits(db, kind, [["requester", requester, 30], ["contact", phone, 6]]);
}
