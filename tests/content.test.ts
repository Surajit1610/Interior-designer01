import { whatsappLink } from "../features/content/whatsapp";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ObjectId } from "mongodb";
import { createMongoClient } from "../lib/db/client";
import { initializeDatabase } from "../lib/db/initialize";
import { listPublishedProjectCards } from "../features/projects/repository";
import { deleteCategory, writeContent } from "../features/content/write";
import { parseContent } from "../features/content/input";
import { MediaError, readImage, uploadLimit } from "../features/media/image-input";

function form(entries: Record<string, string>) {
  const result = new FormData();
  for (const [key, value] of Object.entries(entries)) result.set(key, value);
  return result;
}
function projectForm(categoryId: string, status: string, key: string) {
  return form({
    title: "Test interiors", slug: "test-interiors", shortDescription: "Short project description",
    detailedDescription: "Test project detail", categoryId, propertyType: "House", status,
    cover: JSON.stringify(key ? [{ key, alt: "Test cover" }] : []),
  });
}

test("content parsing enforces known media references, required alt text and ordered galleries", () => {
  const now = new Date();
  const category = new ObjectId().toHexString();
  assert.throws(() => parseContent("projects", projectForm(category, "published", "https://untrusted.example/a.jpg"), now, now));
  assert.throws(() => parseContent("projects", projectForm(category, "published", ""), now, now));
  const project = projectForm(category, "published", "/images/ivory.webp");
  project.set("gallery", JSON.stringify([{ key: "/images/vessel.webp", alt: "Detail" }, { key: "/images/studio.webp", alt: "Studio" }]));
  const result = parseContent("projects", project, now, now);
  assert.ok("gallery" in result);
  assert.deepEqual(result.gallery.map(({ alt }) => alt), ["Detail", "Studio"]);
  project.set("gallery", JSON.stringify([{ key: "/images/vessel.webp", alt: "" }]));
  assert.throws(() => parseContent("projects", project, now, now));
});

const uri = process.env.FORMA_TEST_MONGODB_URI;
test("media rejects unsupported file signatures and oversized bodies before provider upload", async () => {
  const url = "http://localhost/upload";
  const wrong = new Request(url, { method: "POST", body: "Not an image" });
  await assert.rejects(readImage(wrong), (error) => error instanceof MediaError && error.status === 415);
  const large = new Request(url, { method: "POST", body: new Uint8Array(uploadLimit + 1) });
  await assert.rejects(readImage(large), (error) => error instanceof MediaError && error.status === 413);
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  assert.deepEqual(await readImage(new Request(url, { method: "POST", body: png })), Buffer.from(png));
});

test("publishing, archiving, category constraints, settings and media references use isolated MongoDB transactions", {
  skip: uri ? false : "Set FORMA_TEST_MONGODB_URI to a disposable replica set.",
}, async () => {
  if (!uri) return;
  const client = createMongoClient(uri);
  const db = client.db(`forma_cms_${randomUUID().replaceAll("-", "")}_test`);
  try {
    await client.connect();
    await initializeDatabase(db);
    await writeContent(db, "categories", undefined, form({ name: "Residential", slug: "residential" }));
    const category = await db.collection("projectCategories").findOne();
    assert.ok(category);
    const categoryId = String(category._id);

    const now = new Date();
    const asset = await db.collection("mediaAssets").insertOne({
      publicId: "forma/test", secureUrl: "https://res.cloudinary.com/test/image/upload/forma/test.jpg",
      providerAssetId: "media-fixture", width: 100, height: 100, format: "jpg", byteSize: 1000,
      ownerUserId: "test-admin", state: "ready", referenceCount: 0, createdAt: now, updatedAt: now,
    });
    const draft = projectForm(categoryId, "draft", String(asset.insertedId));
    await writeContent(db, "projects", undefined, draft);
    const record = await db.collection("projects").findOne();
    assert.ok(record);
    const projectId = String(record._id);
    assert.deepEqual(await listPublishedProjectCards(db), []);
    assert.equal((await db.collection("mediaAssets").findOne({ _id: asset.insertedId }))?.referenceCount, 1);
    await assert.rejects(deleteCategory(db, categoryId), /Move the projects/);
    assert.ok(await db.collection("projectCategories").findOne({ _id: category._id }));

    const publish = projectForm(categoryId, "published", String(asset.insertedId));
    publish.set("revision", record.updatedAt.toISOString());
    await writeContent(db, "projects", projectId, publish);
    assert.deepEqual((await listPublishedProjectCards(db, { categoryId: category._id })).map(({ slug }) => slug), ["test-interiors"]);
    publish.set("revision", "stale");
    await assert.rejects(writeContent(db, "projects", projectId, publish), /changed while you were editing/);

    await writeContent(db, "projects", projectId, projectForm(categoryId, "archived", "/images/ivory.webp"));
    assert.deepEqual(await listPublishedProjectCards(db), []);
    assert.equal((await db.collection("mediaAssets").findOne({ _id: asset.insertedId }))?.referenceCount, 0);
    await db.collection("mediaAssets").updateOne({ _id: asset.insertedId }, { $set: { state: "deleting" } });
    await assert.rejects(writeContent(db, "projects", projectId, projectForm(categoryId, "draft", String(asset.insertedId))), /no longer available/);

    await writeContent(db, "settings", undefined, form({ name: "Test Studio", description: "Public description", notificationEmail: "owner@example.test" }));
    const settings = await db.collection("businessSettings").findOne({ name: "Test Studio" }, { projection: { notificationEmail: 0 } });
    assert.ok(settings);
    assert.equal("notificationEmail" in settings, false);
  } finally {
    try { await db.dropDatabase(); } finally { await client.close(); }
  }
});

test("WhatsApp links use only a valid business number and encode public context", () => {
  assert.equal(whatsappLink(undefined), undefined);
  assert.equal(whatsappLink("+9123/unsafe"), undefined);
  const url = new URL(whatsappLink("+919000000001", "Kitchen & dining")!);
  assert.equal(url.origin + url.pathname, "https://wa.me/919000000001");
  assert.match(url.searchParams.get("text") ?? "", /Kitchen & dining/);
});
