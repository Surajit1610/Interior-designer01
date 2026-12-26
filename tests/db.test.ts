import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { MongoServerError, ObjectId } from "mongodb";
import { listPublishedProjectCards } from "../features/projects/repository";
import { readDatabaseEnvironment } from "../lib/env";
import { createMongoClient } from "../lib/db/client";
import { collection } from "../lib/db/collections";
import { initializeDatabase } from "../lib/db/initialize";
import { assertDemoSeedTarget, seedDemo } from "../lib/db/seed";
import { budgetPackageSchema, consultationSchema, mediaAssetSchema, projectSchema, leadSchema } from "../lib/db/schemas";

const now = new Date("2027-01-05T05:30:00.000Z");
const timestamps = { createdAt: now, updatedAt: now };

test("database environment validates lazily and does not leak the URI on error", () => {
  assert.equal(readDatabaseEnvironment({ MONGODB_URI: "mongodb://localhost", MONGODB_DB_NAME: "forma_demo" }).FORMA_DEMO_SEED, "false");
  assert.throws(() => readDatabaseEnvironment({ MONGODB_URI: "invalid-secret", MONGODB_DB_NAME: "admin" }),
    /^Error: Invalid database configuration: MONGODB_URI, MONGODB_DB_NAME$/);
});

test("demo seeding requires explicit opt-in and an isolated database name", () => {
  assert.throws(() => assertDemoSeedTarget("forma_production", true));
  assert.throws(() => assertDemoSeedTarget("forma_demo", false));
  assert.doesNotThrow(() => assertDemoSeedTarget("forma_demo", true));
});

test("project publishing requires a safe cover image", () => {
  const project = {
    ...timestamps, title: "Demo", slug: "demo", shortDescription: "Example", detailedDescription: "Example project",
    categoryId: new ObjectId(), propertyType: "Residential",
  };
  assert.equal(projectSchema.parse(project).status, "draft");
  assert.equal(projectSchema.safeParse({ ...project, status: "published" }).success, false);
  assert.equal(projectSchema.safeParse({ ...project, cover: { localPath: "/images/../secret.webp", alt: "Example" } }).success, false);
});

test("budget configuration rejects reversed bounds and duplicate scope keys", () => {
  const scope = { key: "design", label: "Design", multiplierBps: 10000 };
  const pack = {
    ...timestamps, name: "Demo", slug: "demo", description: "Fictional", ratePerSqFt: 1000,
    lowerBps: 9000, upperBps: 11000, scopeOptions: [scope],
  };
  assert.equal(budgetPackageSchema.parse(pack).version, 1);
  assert.equal(budgetPackageSchema.safeParse({ ...pack, upperBps: 8000 }).success, false);
  assert.equal(budgetPackageSchema.safeParse({ ...pack, scopeOptions: [scope, scope] }).success, false);
});

test("public leads require recorded consent, and confirmed consultations require a valid interval", () => {
  const identity = { ...timestamps, reference: "DEMO-001", name: "Demo", phone: "+919000000001" };
  const lead = { ...identity, propertyType: "Apartment", location: "Demo", areaSqFt: 1000, budgetBand: "under-46-lakh", timeline: "6 months", contactConsent: true };
  assert.equal(leadSchema.safeParse(lead).success, false);
  assert.equal(leadSchema.parse({ ...lead, consentAt: now }).status, "New");
  const consultation = { ...identity, typeKey: "online", typeLabel: "Online", requestedStartAt: now, location: "Demo", requirements: "Demo" };
  assert.equal(consultationSchema.parse(consultation).status, "Pending");
  assert.equal(consultationSchema.safeParse({ ...consultation, status: "Confirmed", confirmedStartAt: now }).success, false);
  assert.equal(consultationSchema.safeParse({ ...consultation, status: "Confirmed", confirmedStartAt: now, confirmedEndAt: new Date(now.getTime() + 30 * 60_000) }).success, true);
});

test("ready media requires verified attributes", () => {
  const asset = { ...timestamps, publicId: "forma/demo", ownerUserId: "demo" };
  assert.equal(mediaAssetSchema.parse(asset).state, "reserved");
  assert.equal(mediaAssetSchema.safeParse({ ...asset, state: "ready" }).success, false);
});

const integrationUri = process.env.FORMA_TEST_MONGODB_URI;
test("isolated replica set enforces validators and indexes, and seed reruns preserve edits", {
  skip: integrationUri ? false : "Set FORMA_TEST_MONGODB_URI to a disposable replica set.",
}, async () => {
  if (!integrationUri) return;
  const client = createMongoClient(integrationUri);
  const db = client.db(`forma_${randomUUID().replaceAll("-", "")}_test`);
  try {
    await client.connect();
    await initializeDatabase(db);
    await seedDemo(client, db, true);
    const initial = [4, 4, 5, 3, 1, 1];
    const names = ["projects", "projectCategories", "services", "budgetPackages", "testimonials", "businessSettings"];
    const counts = () => Promise.all(names.map((name) => db.collection(name).countDocuments()));
    assert.deepEqual(await counts(), initial);

    await collection(db, "projects").updateOne({ slug: "ivory" }, { $set: { title: "Owner project edit", slug: "ivory-edited" } });
    await collection(db, "testimonials").updateOne({ isDemo: true }, { $set: { displayName: "Owner testimonial edit" } });
    await initializeDatabase(db);
    await seedDemo(client, db, true);

    assert.deepEqual(await counts(), initial);
    const project = await collection(db, "projects").findOne({ slug: "ivory-edited" });
    assert.ok(project);
    assert.equal(project.title, "Owner project edit");
    assert.ok(await collection(db, "projectCategories").findOne({ _id: project.categoryId }));
    const categories = await listPublishedProjectCards(db, { categoryId: project.categoryId, limit: 1 });
    assert.deepEqual(categories.map(({ slug }) => slug), ["ivory-edited"]);
    assert.equal("detailedDescription" in categories[0], false);
    assert.equal((await collection(db, "testimonials").findOne({ isDemo: true }))?.displayName, "Owner testimonial edit");
    assert.equal(await collection(db, "leads").countDocuments(), 0);
    assert.equal(await db.listCollections({ name: "user" }).hasNext(), false);
    assert.ok((await db.collection("rateLimitBuckets").indexes()).some((index) => index.expireAfterSeconds === 0));
    assert.ok((await db.collection("leads").indexes()).some((index) => index.unique && index.partialFilterExpression));

    const missingCover = { ...project, slug: "invalid-project", _id: new ObjectId() };
    await assert.rejects(db.collection("projects").insertOne({ ...missingCover, cover: null }),
      (error) => error instanceof MongoServerError && error.code === 121);
    await assert.rejects(collection(db, "projects").insertOne({ ...project, _id: new ObjectId() }),
      (error) => error instanceof MongoServerError && error.code === 11000);

    const slot = { calendarId: "studio", slotStartAt: now, consultationId: new ObjectId(), createdAt: now };
    await collection(db, "consultationSlots").insertOne(slot);
    await assert.rejects(collection(db, "consultationSlots").insertOne({ ...slot, consultationId: new ObjectId() }),
      (error) => error instanceof MongoServerError && error.code === 11000);
  } finally {
    try {
      await db.dropDatabase();
    } finally {
      await client.close();
    }
  }
});
