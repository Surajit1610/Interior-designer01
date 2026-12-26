import { z } from "zod";
import { attributionKeys, budgetBands, consultationStatuses, leadStatuses, propertyTypes } from "./model";
import { indiaInput } from "./time";

export class OfficeError extends Error {}

export const recordId = z.string().regex(/^[0-9a-f]{24}$/i);
export const noteInput = z.string().trim().min(1).max(4000);
export const leadStatusInput = z.enum(leadStatuses);
export const consultationStatusInput = z.enum(consultationStatuses);
export const dateInput = z.iso.date().refine((value) => value >= "2000-01-01" && value <= "2200-12-31");
const str = (max: number) => z.string().trim().min(1).max(max);
const contactPhone = z.string().trim().max(30).transform((input) => {
  const clean = input.replace(/[ ().-]/g, "");
  if (/^[6-9]\d{9}$/.test(clean)) return "+91" + clean;
  if (/^0[6-9]\d{9}$/.test(clean)) return "+91" + clean.slice(1);
  if (/^00[1-9]/.test(clean)) return "+" + clean.slice(2);
  return clean;
}).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number with country code."));

const identity = { name: str(120), phone: contactPhone, email: z.email().max(254).toLowerCase().optional() };
const leadInput = z.object({
  ...identity, propertyType: z.enum(propertyTypes), location: str(160), areaSqFt: z.coerce.number().int().min(1).max(1_000_000),
  serviceSlugs: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100)).max(20).transform((items) => [...new Set(items)].sort()),
  budgetBand: z.enum(budgetBands.map(([key]) => key)), timeline: str(120), requirements: str(4000).optional(),
  contactConsent: z.boolean(),
});
const appointmentInput = z.object({ ...identity, typeKey: str(100), location: str(160), requirements: str(4000) });
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
export function parseIndiaTime(value: unknown) {
  const text = localDateTime.parse(value);
  dateInput.parse(text.slice(0, 10));
  const result = new Date(text + ":00+05:30");
  if (Number.isNaN(result.getTime()) || indiaInput(result) !== text) throw new OfficeError("Enter a valid date and time in IST.");
  return result;
}
export function checkRequestedSlot(start: Date, now = new Date()) {
  if (start <= now || start.getTime() > now.getTime() + 365 * 86400_000) {
    throw new OfficeError("Choose a future slot within the next year.");
  }
  if (start.getTime() % (15 * 60_000)) throw new OfficeError("Choose a time on a 15-minute boundary.");
}

export function field(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}
function contact(form: FormData) {
  return { name: field(form, "name"), phone: field(form, "phone"), email: field(form, "email") || undefined };
}
export function parseLead(form: FormData, isPublic: boolean) {
  const lead = leadInput.parse({
    ...contact(form), propertyType: field(form, "propertyType"), location: field(form, "location"),
    areaSqFt: field(form, "areaSqFt"), serviceSlugs: form.getAll("serviceSlugs"),
    budgetBand: field(form, "budgetBand"), timeline: field(form, "timeline"), requirements: field(form, "requirements") || undefined,
    contactConsent: field(form, "contactConsent") === "on",
  });
  if (isPublic && !lead.contactConsent) throw new OfficeError("Confirm that FORMA may contact you about this enquiry.");
  const attribution = Object.fromEntries(attributionKeys.flatMap((key) => {
    const value = z.string().max(120).safeParse(field(form, "utm_" + key));
    return value.success && value.data ? [[key, value.data]] : [];
  }));
  const submissionKey = isPublic ? z.uuid().parse(field(form, "submissionKey")) : undefined;
  return { ...lead, attribution, submissionKey };
}

export function parseConsultation(form: FormData) {
  const input = appointmentInput.parse({
    ...contact(form), typeKey: field(form, "typeKey"), location: field(form, "location"), requirements: field(form, "requirements"),
  });
  return {
    ...input,
    requestedStartAt: parseIndiaTime(field(form, "date") + "T" + field(form, "time")),
    submissionKey: z.uuid().parse(field(form, "submissionKey")),
  };
}
