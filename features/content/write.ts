import { MongoServerError, ObjectId, type Db, type Document } from "mongodb";
import { asId, parseContent } from "./input";
import { contentSections, type ContentSection } from "./model";

export class ContentError extends Error {}

function referencedAssets(document: Document | null) {
  const counts = new Map<string, number>();
  if (!document) return counts;
  const media = [document.cover, ...(document.gallery ?? []), document.image, document.logo,
    document.editorial?.beforeAfter?.before, document.editorial?.beforeAfter?.after];
  for (const image of media) {
    if (image?.assetId instanceof ObjectId) {
      const key = image.assetId.toHexString();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

export async function writeContent(db: Db, section: ContentSection, recordId: string | undefined, form: FormData) {
  const namespace = db.collection(contentSections[section].collection);
  const id = section === "settings" ? "studio" : recordId ? asId.parse(recordId) : new ObjectId();
  const filter: Document = { _id: id };

  try {
    await db.client.withSession((session) => session.withTransaction(async () => {
      const before = await namespace.findOne(filter, { session });
      if (recordId && !before) throw new ContentError("This record no longer exists.");
      const revision = form.get("revision");
      if (revision !== null && revision !== (before?.updatedAt?.toISOString() ?? "")) {
        throw new ContentError("This record changed while you were editing. Reload it before saving.");
      }
      const now = new Date();
      const next: Document = parseContent(section, form, before?.createdAt ?? now, now);
      if (section === "projects") {
        if (next.status === "published" && before?.publishedAt) next.publishedAt = before.publishedAt;
        const category = await db.collection("projectCategories").updateOne(
          { _id: next.categoryId }, { $inc: { referenceRevision: 1 } }, { session },
        );
        if (!category.matchedCount) throw new ContentError("Choose an existing project category.");
      }
      const projects = [next.projectId, next.editorial?.spotlightProjectId, next.editorial?.beforeAfter?.projectId];
      for (const projectId of projects) {
        if (projectId && !await db.collection("projects").findOne({ _id: projectId }, { session, projection: { _id: 1 } })) {
          throw new ContentError("A linked project no longer exists.");
        }
      }
      const previous = referencedAssets(before);
      const following = referencedAssets(next);
      for (const key of new Set([...previous.keys(), ...following.keys()])) {
        const delta = (following.get(key) ?? 0) - (previous.get(key) ?? 0);
        if (!delta) continue;
        const media = await db.collection("mediaAssets").updateOne(
          { _id: new ObjectId(key), state: "ready", referenceCount: { $gte: Math.max(0, -delta) } },
          { $inc: { referenceCount: delta }, $unset: { expiresAt: "" }, $set: { updatedAt: now } },
          { session },
        );
        if (!media.modifiedCount) throw new ContentError("An image is no longer available. Select another image.");
      }
      if (section === "categories" && before?.referenceRevision !== undefined) next.referenceRevision = before.referenceRevision;
      await namespace.replaceOne(filter, { ...next, _id: id }, { session, upsert: !before, ignoreUndefined: true });
    }));
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) throw new ContentError("This slug is already in use.");
    throw error;
  }
}

export async function deleteCategory(db: Db, id: string) {
  const _id = asId.parse(id);
  await db.client.withSession((session) => session.withTransaction(async () => {
    const removed = await db.collection("projectCategories").deleteOne({ _id }, { session });
    if (!removed.deletedCount) throw new ContentError("This category no longer exists.");
    if (await db.collection("projects").findOne({ categoryId: _id }, { session, projection: { _id: 1 } })) {
      throw new ContentError("Move the projects to another category before deleting this one.");
    }
  }));
}
