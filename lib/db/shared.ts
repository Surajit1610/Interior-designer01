import { ObjectId } from "mongodb";
import { z } from "zod";

export const businessTimezone = "Asia/Kolkata";
export const slotMinutes = 15;

export const objectId = z.instanceof(ObjectId);
export const text = (max: number) => z.string().trim().min(1).max(max);
export const slug = text(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const whole = (min: number, max: number) => z.number().int().min(min).max(max);
export const money = whole(0, 1_000_000_000);
export const bps = whole(1, 100_000);
export const area = whole(1, 1_000_000);
export const phone = z.string().trim().regex(/^\+[1-9]\d{7,14}$/);
export const email = z.email().max(254).toLowerCase();
export const httpsUrl = z.url({ protocol: /^https$/ }).max(2048);
export const date = z.date();
export const timestamps = { createdAt: date, updatedAt: date };
export const displayOrder = whole(0, 100_000).default(0);
export const seo = z.strictObject({ title: text(90).optional(), description: text(320).optional() });
export const media = z.union([
  z.strictObject({ localPath: z.string().regex(/^\/images\/[a-z0-9-]+\.webp$/), alt: text(250) }),
  z.strictObject({ assetId: objectId, alt: text(250) }),
]);

export function paginationLimit(limit = 20): number {
  return whole(1, 100).parse(limit);
}
