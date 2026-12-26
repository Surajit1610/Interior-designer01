import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createMongoClient } from "../lib/db/client";
import { collection } from "../lib/db/collections";
import { consultationActivitySchema, consultationSchema, leadActivitySchema, leadSchema } from "../lib/db/schemas";
import { slotMinutes } from "../lib/db/shared";
import { assertDemoSeedTarget } from "../lib/db/seed";
import { readDatabaseEnvironment } from "../lib/env";

async function run() {
  for (const file of [".env.local", ".env"]) if (existsSync(file)) loadEnvFile(file);
  const env = readDatabaseEnvironment();
  assertDemoSeedTarget(env.MONGODB_DB_NAME, env.FORMA_DEMO_SEED === "true");
  const client = createMongoClient(env.MONGODB_URI);
  const db = client.db(env.MONGODB_DB_NAME);
  const now = new Date();
  const day = 86_400_000;
  const slotMs = slotMinutes * 60_000;
  const fixtures = [
    { reference: "DEMO-LEAD-001", name: "Sample Client · Pune Apartment", location: "Pune", status: "New", areaSqFt: 1100, daysAgo: 1 },
    { reference: "DEMO-LEAD-002", name: "Sample Client · Bengaluru Residence", location: "Bengaluru", status: "Qualified", areaSqFt: 1850, daysAgo: 4 },
    { reference: "DEMO-LEAD-003", name: "Sample Client · Mumbai Apartment", location: "Mumbai", status: "Converted", areaSqFt: 1450, daysAgo: 9 },
  ] as const;

  try {
    await client.connect();
    await client.withSession((session) => session.withTransaction(async () => {
      for (const [index, fixture] of fixtures.entries()) {
        const { daysAgo, ...details } = fixture;
        const createdAt = new Date(now.getTime() - daysAgo * day);
        const phone = "+1202555010" + index;
        const lead = leadSchema.parse({
          ...details, phone, source: "manual", contactConsent: false, propertyType: "Apartment",
          budgetBand: "under-46-lakh", timeline: "Within three months", requirements: "Fictional presentation enquiry.",
          createdAt, updatedAt: now, ...(index === 1 ? { followUpAt: new Date(now.getTime() - day) } : {}),
        });
        const leads = collection(db, "leads");
        const inserted = await leads.updateOne({ reference: lead.reference }, { $setOnInsert: lead }, { session, upsert: true });
        if (inserted.upsertedId) {
          await collection(db, "leadActivities").insertOne(leadActivitySchema.parse({
            leadId: inserted.upsertedId, kind: "create", createdAt,
          }), { session });
        }
        if (index === 2) continue;

        const reference = "DEMO-CONSULT-00" + (index + 1);
        const appointments = collection(db, "consultations");
        if (await appointments.findOne({ reference }, { session, projection: { _id: 1 } })) continue;
        const linkedLead = await leads.findOne({ reference: lead.reference }, { session, projection: { _id: 1 } });
        const requestedStartAt = new Date(Math.ceil((now.getTime() + (index + 2) * day) / slotMs) * slotMs);
        const confirmed = index === 1;
        const confirmedEndAt = new Date(requestedStartAt.getTime() + 30 * 60_000);
        const consultation = consultationSchema.parse({
          reference, leadId: linkedLead?._id, name: lead.name, phone, location: lead.location,
          typeKey: "online", typeLabel: "Online consultation", durationMinutes: 30, requestedStartAt,
          requirements: "Fictional presentation consultation.", createdAt, updatedAt: now,
          status: confirmed ? "Confirmed" : "Pending", version: confirmed ? 2 : 1,
          ...(confirmed ? { confirmedStartAt: requestedStartAt, confirmedEndAt } : {}),
        });
        const { insertedId: consultationId } = await appointments.insertOne(consultation, { session });
        await collection(db, "consultationActivities").insertOne(consultationActivitySchema.parse({
          consultationId, kind: "request", createdAt, after: { status: "Pending" },
        }), { session });
        if (confirmed) {
          const slots = [];
          for (let time = requestedStartAt.getTime(); time < confirmedEndAt.getTime(); time += slotMs) {
            slots.push({ consultationId, calendarId: "studio", slotStartAt: new Date(time), createdAt: now });
          }
          await collection(db, "consultationSlots").insertMany(slots, { session });
          await collection(db, "consultationActivities").insertOne(consultationActivitySchema.parse({
            consultationId, kind: "confirm", createdAt: now, before: { status: "Pending" },
            after: { status: "Confirmed", startAt: requestedStartAt, endAt: confirmedEndAt },
          }), { session });
        }
      }
    }));
    console.log("Three fictional leads and two fictional consultations are available.");
  } finally {
    await client.close();
  }
}

run().catch((error: unknown) => {
  const message = error instanceof Error && error.message.startsWith("Demo seeding requires") ? error.message
    : "Could not seed demo office records. Check the database configuration and slot availability.";
  console.error(message);
  process.exitCode = 1;
});
