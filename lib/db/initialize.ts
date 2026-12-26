import { MongoServerError, type Db, type Document, type IndexDescription } from "mongodb";
import type { CollectionName } from "./collections";

const string = { bsonType: "string", minLength: 1 };
const date = { bsonType: "date" };
const id = { bsonType: "objectId" };
const bool = { bsonType: "bool" };
const integer = (minimum = 0) => ({ bsonType: ["int", "long"], minimum });
const bounded = (maxItems: number) => ({ bsonType: "array", maxItems });
const enumOf = (...values: string[]) => ({ enum: values });
const timestamps = { createdAt: date, updatedAt: date };
const ordered = { ...timestamps, displayOrder: integer() };

function shape(required: Document, optional: Document = {}): Document {
  return { $jsonSchema: { bsonType: "object", required: Object.keys(required), properties: { ...required, ...optional } } };
}

const unique = (field: string): IndexDescription => ({ key: { [field]: 1 }, unique: true });
const uniqueString = (field: string): IndexDescription => ({
  ...unique(field), partialFilterExpression: { [field]: { $type: "string" } },
});
const ttl = (field: string): IndexDescription => ({ key: { [field]: 1 }, expireAfterSeconds: 0 });

const identity = { reference: string, name: string, phone: string, ...timestamps };
const optionalIdentity = { submissionKey: string, email: string };

const definitions: Record<CollectionName, { validator: Document; indexes: IndexDescription[] }> = {
  projectCategories: {
    validator: shape({ name: string, slug: string, ...ordered }),
    indexes: [unique("slug"), { key: { displayOrder: 1, _id: 1 } }],
  },
  projects: {
    validator: {
      $and: [
        shape({
          title: string, slug: string, shortDescription: string, detailedDescription: string,
          categoryId: id, propertyType: string, featured: bool, isDemo: bool, gallery: bounded(30),
          status: enumOf("draft", "published", "archived"), ...ordered,
        }, { cover: { bsonType: "object" }, publishedAt: date }),
        { $or: [{ status: { $ne: "published" } }, { cover: { $exists: true } }] },
      ],
    },
    indexes: [
      unique("slug"),
      { key: { status: 1, categoryId: 1, displayOrder: 1, _id: 1 } },
      { key: { status: 1, featured: -1, displayOrder: 1, _id: 1 } },
    ],
  },
  services: {
    validator: shape({
      name: string, slug: string, shortDescription: string, detailedDescription: string,
      features: bounded(20), active: bool, ...ordered,
    }),
    indexes: [unique("slug"), { key: { active: 1, displayOrder: 1, _id: 1 } }],
  },
  testimonials: {
    validator: shape({ displayName: string, content: string, published: bool, featured: bool, isDemo: bool, ...ordered }, { projectId: id }),
    indexes: [{ key: { published: 1, featured: -1, displayOrder: 1, _id: 1 } }, { key: { projectId: 1 } }],
  },
  budgetPackages: {
    validator: {
      $and: [
        shape({
          name: string, slug: string, description: string, ratePerSqFt: integer(1), minimumCost: integer(),
          lowerBps: integer(1), upperBps: integer(1), scopeOptions: bounded(20), inclusions: bounded(20),
          version: integer(1), isDemo: bool, active: bool, ...ordered,
        }),
        { $expr: { $lte: ["$lowerBps", "$upperBps"] } },
      ],
    },
    indexes: [unique("slug"), { key: { active: 1, displayOrder: 1, _id: 1 } }],
  },
  businessSettings: {
    validator: shape({ _id: enumOf("studio"), name: string, description: string, timezone: enumOf("Asia/Kolkata"), consultationTypes: bounded(20), ...timestamps }),
    indexes: [],
  },
  leads: {
    validator: {
      $and: [
        shape({
          ...identity, propertyType: string, location: string, areaSqFt: integer(1), services: bounded(20),
          budgetBand: string, timeline: string, source: string, contactConsent: bool,
          status: enumOf("New", "Contacted", "Qualified", "Consultation Scheduled", "Proposal Sent", "Converted", "Lost"),
        }, { ...optionalIdentity, followUpAt: date, archivedAt: date, consentAt: date }),
        { $or: [{ source: "manual" }, { contactConsent: true, consentAt: { $exists: true } }] },
      ],
    },
    indexes: [
      unique("reference"), uniqueString("submissionKey"),
      { key: { createdAt: -1, _id: -1 } },
      { key: { archivedAt: 1, status: 1, createdAt: -1, _id: -1 } },
      { key: { archivedAt: 1, source: 1, createdAt: -1 } },
      { key: { archivedAt: 1, budgetBand: 1, createdAt: -1 } },
      { key: { archivedAt: 1, followUpAt: 1 } }, { key: { phone: 1 } }, { key: { email: 1 } },
    ],
  },
  leadActivities: {
    validator: shape({ leadId: id, kind: enumOf("note", "status_change", "follow_up", "create", "edit", "archive"), createdAt: date }),
    indexes: [{ key: { leadId: 1, createdAt: -1, _id: -1 } }],
  },
  consultations: {
    validator: {
      $and: [
        shape({
          ...identity, typeKey: string, typeLabel: string, requestedStartAt: date, location: string,
          requirements: string, version: integer(1), status: enumOf("Pending", "Confirmed", "Rescheduled", "Completed", "Cancelled"),
        }, { ...optionalIdentity, leadId: id, confirmedStartAt: date, confirmedEndAt: date }),
        { $or: [
          { status: { $in: ["Pending", "Cancelled"] }, confirmedStartAt: { $exists: false }, confirmedEndAt: { $exists: false } },
          { confirmedStartAt: { $exists: true }, confirmedEndAt: { $exists: true }, $expr: { $lt: ["$confirmedStartAt", "$confirmedEndAt"] } },
        ] },
      ],
    },
    indexes: [
      unique("reference"), uniqueString("submissionKey"),
      { key: { status: 1, confirmedStartAt: 1 } }, { key: { requestedStartAt: 1, _id: 1 } },
      { key: { leadId: 1, createdAt: -1 } },
    ],
  },
  consultationActivities: {
    validator: shape({ consultationId: id, kind: enumOf("note", "request", "confirm", "reschedule", "complete", "cancel", "link"), createdAt: date }),
    indexes: [{ key: { consultationId: 1, createdAt: -1, _id: -1 } }],
  },
  consultationSlots: {
    validator: shape({ calendarId: string, slotStartAt: date, consultationId: id, createdAt: date }),
    indexes: [{ key: { calendarId: 1, slotStartAt: 1 }, unique: true }, { key: { consultationId: 1 } }],
  },
  mediaAssets: {
    validator: {
      $and: [
        shape({
          publicId: string, state: enumOf("reserved", "ready", "deleting", "deleted"),
          ownerUserId: string, referenceCount: integer(), ...timestamps,
        }, { providerAssetId: string, secureUrl: string, width: integer(1), height: integer(1), format: string, byteSize: integer(1), expiresAt: date }),
        { $or: [{ state: { $ne: "ready" } }, {
          providerAssetId: { $exists: true }, secureUrl: { $exists: true }, width: { $exists: true },
          height: { $exists: true }, format: { $exists: true }, byteSize: { $exists: true },
        }] },
      ],
    },
    indexes: [unique("publicId"), uniqueString("providerAssetId"), { key: { state: 1, expiresAt: 1 } }],
  },
  notificationOutbox: {
    validator: shape({
      eventKey: string, template: string, recordType: enumOf("lead", "consultation"), recordId: id, recipient: string,
      payload: { bsonType: "object" }, state: enumOf("pending", "sending", "sent", "failed"),
      attempts: integer(), nextAttemptAt: date, ...timestamps,
    }, { purgeAt: date }),
    indexes: [unique("eventKey"), { key: { state: 1, nextAttemptAt: 1 } }, ttl("purgeAt")],
  },
  rateLimitBuckets: {
    validator: shape({ _id: string, count: integer(), expiresAt: date }),
    indexes: [ttl("expiresAt")],
  },
};

export const databaseSchemaVersion = 1;

export async function initializeDatabase(db: Db) {
  for (const [name, definition] of Object.entries(definitions)) {
    const options = {
      validator: definition.validator,
      validationLevel: "strict" as const,
      validationAction: "error" as const,
    };
    try {
      await db.createCollection(name, options);
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 48) throw error;
      await db.command({ collMod: name, ...options });
    }

    if (definition.indexes.length > 0) {
      await db.collection(name).createIndexes(definition.indexes);
    }
  }
}
