import { z } from "zod";
import { area, bps, businessTimezone, date, displayOrder, email, httpsUrl, media, money, objectId, phone, seo, slotMinutes, slug, text, timestamps, whole } from "./shared";

const withOrder = { displayOrder, ...timestamps };
const demo = z.boolean().default(false);
const short = text(320);
const detail = text(12_000);
const version = whole(1, 1_000_000).default(1);
const consultationStatus = z.enum(["Pending", "Confirmed", "Rescheduled", "Completed", "Cancelled"]);
const leadStatus = z.enum(["New", "Contacted", "Qualified", "Consultation Scheduled", "Proposal Sent", "Converted", "Lost"]);

export const categorySchema = z.strictObject({
  name: text(120), slug, description: short.optional(), ...withOrder,
});

export const projectSchema = z.strictObject({
  title: text(160), slug, shortDescription: short, detailedDescription: detail,
  categoryId: objectId, propertyType: text(80), location: text(160).optional(),
  areaSqFt: area.optional(), style: text(120).optional(), completionDate: z.iso.date().optional(),
  cover: media.optional(), gallery: z.array(media).max(30).default([]),
  featured: z.boolean().default(false), status: z.enum(["draft", "published", "archived"]).default("draft"),
  isDemo: demo, seo: seo.optional(), publishedAt: date.optional(), ...withOrder,
}).refine((project) => project.status !== "published" || project.cover !== undefined, {
  path: ["cover"], message: "Published projects need a cover image.",
});

export const serviceSchema = z.strictObject({
  name: text(160), slug, shortDescription: short, detailedDescription: detail, image: media.optional(),
  features: z.array(text(200)).max(20).default([]), active: z.boolean().default(false),
  seo: seo.optional(), ...withOrder,
});

export const testimonialSchema = z.strictObject({
  displayName: text(120), content: text(2000), image: media.optional(), rating: whole(1, 5).optional(),
  projectId: objectId.optional(), featured: z.boolean().default(false), published: z.boolean().default(false),
  isDemo: demo, ...withOrder,
});

const scope = z.strictObject({ key: slug, label: text(120), multiplierBps: bps });

export const budgetPackageSchema = z.strictObject({
  name: text(120), slug, description: short, ratePerSqFt: whole(1, 100_000),
  minimumCost: money.default(0), lowerBps: bps, upperBps: bps,
  inclusions: z.array(text(200)).max(20).default([]), scopeOptions: z.array(scope).min(1).max(20),
  propertyTypes: z.array(text(80)).max(20).optional(), version,
  active: z.boolean().default(false), isDemo: demo, ...withOrder,
}).refine((item) => item.lowerBps <= item.upperBps, {
  path: ["upperBps"], message: "The upper estimate factor must be at least the lower factor.",
}).refine((item) => new Set(item.scopeOptions.map(({ key }) => key)).size === item.scopeOptions.length, {
  path: ["scopeOptions"], message: "Scope keys must be unique.",
});

export const settingsSchema = z.strictObject({
  _id: z.literal("studio"), name: text(120), description: detail, logo: media.optional(),
  publicPhone: phone.optional(), whatsappNumber: phone.optional(), publicEmail: email.optional(),
  notificationEmail: email.optional(), address: text(500).optional(), openingHours: text(500).optional(),
  socialLinks: z.array(z.strictObject({ label: text(60), url: httpsUrl })).max(12).default([]),
  mapUrl: httpsUrl.optional(), defaultSeo: seo.optional(),
  editorial: z.strictObject({
    spotlightProjectId: objectId.optional(),
    beforeAfter: z.strictObject({ projectId: objectId, before: media, after: media }).optional(),
  }).optional(),
  consultationTypes: z.array(z.strictObject({
    key: slug, label: text(120), active: z.boolean(), durationMinutes: whole(slotMinutes, 480).multipleOf(slotMinutes),
  })).max(20).refine((items) => new Set(items.map(({ key }) => key)).size === items.length),
  timezone: z.literal(businessTimezone).default(businessTimezone), ...timestamps,
});

const estimateSnapshot = z.strictObject({
  packageId: objectId, version, packageName: text(120), ratePerSqFt: whole(1, 100_000),
  propertyType: text(80).optional(),
  areaSqFt: area, scope, minimumCost: money, lowerBps: bps, upperBps: bps, low: money, high: money,
  currency: z.literal("INR"), isDemo: demo, calculatedAt: date,
}).refine((estimate) => estimate.low <= estimate.high && estimate.lowerBps <= estimate.upperBps);

const identity = {
  reference: text(48), name: text(120), phone, email: email.optional(),
  submissionKey: z.uuid().optional(), requestFingerprint: text(128).optional(),
  ...timestamps,
};

export const leadSchema = z.strictObject({
  ...identity, propertyType: text(80), location: text(160), areaSqFt: area,
  services: z.array(z.strictObject({ serviceId: objectId, name: text(160) })).max(20).default([]),
  budgetBand: slug, timeline: text(120), requirements: text(4000).optional(),
  source: slug.default("website"), contactConsent: z.boolean(), consentAt: date.optional(),
  attribution: z.strictObject({
    source: text(120).optional(), medium: text(120).optional(), campaign: text(120).optional(),
    term: text(120).optional(), content: text(120).optional(),
  }).optional(),
  status: leadStatus.default("New"), estimateSnapshot: estimateSnapshot.optional(),
  followUpAt: date.optional(), archivedAt: date.optional(),
}).refine((lead) => lead.source === "manual" || (lead.contactConsent && lead.consentAt !== undefined), {
  path: ["consentAt"], message: "Public enquiries require recorded consent.",
});

const activity = { actorUserId: text(128).optional(), createdAt: date, note: text(4000).optional() };
export const leadActivitySchema = z.strictObject({
  ...activity, leadId: objectId, kind: z.enum(["note", "status_change", "follow_up", "create", "edit", "archive"]),
  fromStatus: leadStatus.optional(), toStatus: leadStatus.optional(),
  previousFollowUpAt: date.optional(), nextFollowUpAt: date.optional(),
}).refine((event) => event.kind !== "note" || event.note !== undefined)
  .refine((event) => event.kind !== "status_change" || (event.fromStatus !== undefined && event.toStatus !== undefined));

const onSlotGrid = (value: Date) => value.getTime() % (slotMinutes * 60_000) === 0;
export const consultationSchema = z.strictObject({
  ...identity, leadId: objectId.optional(), typeKey: slug, typeLabel: text(120),
  requestedStartAt: date, location: text(160), requirements: text(4000), version,
  durationMinutes: whole(slotMinutes, 480).multipleOf(slotMinutes).optional(),
  status: consultationStatus.default("Pending"), confirmedStartAt: date.optional(), confirmedEndAt: date.optional(),
}).refine((request) => {
  const { status, confirmedStartAt: start, confirmedEndAt: end } = request;
  if (!start && !end) return !["Confirmed", "Rescheduled", "Completed"].includes(status);
  return start !== undefined && end !== undefined && start < end && onSlotGrid(start) && onSlotGrid(end);
}, { path: ["confirmedStartAt"], message: "A confirmed schedule requires an ordered interval on the slot grid." });

const schedule = z.strictObject({ status: consultationStatus, startAt: date.optional(), endAt: date.optional() });
export const consultationActivitySchema = z.strictObject({
  ...activity, consultationId: objectId,
  kind: z.enum(["note", "request", "confirm", "reschedule", "complete", "cancel", "link"]),
  before: schedule.optional(), after: schedule.optional(),
}).refine((event) => event.kind !== "note" || event.note !== undefined);

export const consultationSlotSchema = z.strictObject({
  calendarId: slug.default("studio"), slotStartAt: date.refine(onSlotGrid),
  consultationId: objectId, createdAt: date,
});

export const mediaAssetSchema = z.strictObject({
  publicId: text(240), providerAssetId: text(160).optional(), secureUrl: httpsUrl.optional(),
  width: whole(1, 20_000).optional(), height: whole(1, 20_000).optional(),
  format: z.enum(["jpg", "jpeg", "png", "webp", "avif"]).optional(), byteSize: whole(1, 10_000_000).optional(),
  state: z.enum(["reserved", "ready", "deleting", "deleted"]).default("reserved"),
  ownerUserId: text(128), referenceCount: whole(0, 1_000_000).default(0),
  expiresAt: date.optional(), ...timestamps,
}).refine((asset) => asset.state !== "ready" || (
  asset.providerAssetId && asset.secureUrl && asset.width && asset.height && asset.format && asset.byteSize
), { message: "Ready media requires provider metadata." });

export const outboxSchema = z.strictObject({
  eventKey: text(240), template: z.enum([
    "enquiry_owner", "enquiry_acknowledgement", "consultation_owner",
    "consultation_confirmed", "consultation_rescheduled", "consultation_cancelled",
  ]),
  recordType: z.enum(["lead", "consultation"]), recordId: objectId, recipient: email,
  payload: z.strictObject({ reference: text(48), displayName: text(120), scheduledAt: date.optional() }),
  state: z.enum(["pending", "sending", "sent", "failed"]).default("pending"),
  attempts: whole(0, 100).default(0), nextAttemptAt: date, claimedUntil: date.optional(),
  firstAttemptAt: date.optional(), claimToken: z.uuid().optional(),
  providerMessageId: text(200).optional(), lastError: text(300).optional(), purgeAt: date.optional(), ...timestamps,
});

export const rateLimitSchema = z.strictObject({ _id: text(240), count: whole(0, 1_000_000).default(0), expiresAt: date });

export const documentSchemas = {
  projectCategories: categorySchema, projects: projectSchema, services: serviceSchema,
  testimonials: testimonialSchema, budgetPackages: budgetPackageSchema, businessSettings: settingsSchema,
  leads: leadSchema, leadActivities: leadActivitySchema, consultations: consultationSchema,
  consultationActivities: consultationActivitySchema, consultationSlots: consultationSlotSchema,
  mediaAssets: mediaAssetSchema, notificationOutbox: outboxSchema, rateLimitBuckets: rateLimitSchema,
};
