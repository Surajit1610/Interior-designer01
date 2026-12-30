import "server-only";
import { ObjectId, type Document } from "mongodb";
import { getDatabase } from "../../lib/db";
import { imageResolver } from "./public-data";
import { rawId } from "./input";
import { contentSections, localImages, type ContentSection, type ImageReference } from "./model";

export type MediaChoice = { key: string; label: string; src: string };
export type SelectChoice = { value: string; label: string };
export type EditorValues = Record<string, string | boolean | ImageReference[]>;

export async function adminRecord(section: ContentSection, id?: string) {
  const db = await getDatabase();
  if (section === "settings") return db.collection("businessSettings").findOne({ _id: "studio" } as Document);
  if (!id || !rawId.safeParse(id).success) return null;
  return db.collection(contentSections[section].collection).findOne({ _id: new ObjectId(id) });
}

export async function adminList(section: ContentSection, after?: string) {
  const db = await getDatabase();
  const cursor = rawId.safeParse(after);
  const rows = await db.collection(contentSections[section].collection)
    .find(cursor.success ? { _id: { $gt: new ObjectId(cursor.data) } } : {})
    .project({ title: 1, name: 1, displayName: 1, slug: 1, status: 1, active: 1, published: 1,
      categoryId: 1, location: 1, propertyType: 1, shortDescription: 1, description: 1,
      content: 1, rating: 1, displayOrder: 1, cover: 1, image: 1, featured: 1 })
    .sort({ _id: 1 }).limit(31).toArray();

  const ids = rows.map((row) => row._id);
  const [resolve, categories, projectCounts] = await Promise.all([
    imageResolver(db, rows.map((row) => row.cover ?? row.image)),
    section === "projects" ? db.collection("projectCategories").find(
      { _id: { $in: rows.map((row) => row.categoryId) } }, { projection: { name: 1 } },
    ).toArray() : [],
    section === "categories" ? db.collection("projects").aggregate<{ _id: ObjectId; count: number }>([
      { $match: { categoryId: { $in: ids } } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]).toArray() : [],
  ]);
  return rows.map((row) => ({
    record: row,
    thumbnail: resolve(row.cover ?? row.image),
    category: categories.find((category) => category._id.equals(row.categoryId))?.name,
    projectCount: projectCounts.find((group) => group._id.equals(row._id))?.count ?? 0,
  }));
}

export async function editorChoices() {
  const db = await getDatabase();
  const [categories, projects, images] = await Promise.all([
    db.collection("projectCategories").find({}, { projection: { name: 1 } }).sort({ name: 1 }).limit(250).toArray(),
    db.collection("projects").find({}, { projection: { title: 1 } }).sort({ title: 1 }).limit(250).toArray(),
    db.collection("mediaAssets").find({ state: "ready" }, { projection: { secureUrl: 1, publicId: 1 } }).sort({ createdAt: -1 }).limit(250).toArray(),
  ]);
  return {
    categories: categories.map((row) => ({ value: String(row._id), label: String(row.name) })),
    projects: projects.map((row) => ({ value: String(row._id), label: String(row.title) })),
    media: [...localImages, ...images.map((row) => ({ key: String(row._id), label: String(row.publicId), src: String(row.secureUrl) }))],
  };
}

function imageReferences(values: Document[]): ImageReference[] {
  return values.filter(Boolean).map((image) => ({ key: image.localPath || String(image.assetId), alt: String(image.alt) }));
}
export async function addCurrentMedia(choices: MediaChoice[], values: EditorValues) {
  const selected = Object.values(values).flatMap((value) => Array.isArray(value) ? value.map(({ key }) => key) : []);
  const missing = [...new Set(selected)].filter((key) => rawId.safeParse(key).success && !choices.some((item) => item.key === key));
  if (!missing.length) return choices;
  const db = await getDatabase();
  const images = await db.collection("mediaAssets").find(
    { _id: { $in: missing.map((key) => new ObjectId(key)) }, state: "ready" },
    { projection: { secureUrl: 1, publicId: 1 } },
  ).limit(missing.length).toArray();
  return [...choices, ...images.map((row) => ({ key: String(row._id), label: String(row.publicId), src: String(row.secureUrl) }))];
}

export function editorValues(row: Document | null): EditorValues {
  if (!row) return {};
  const values: EditorValues = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === "string" || typeof value === "number" || value instanceof ObjectId) values[key] = String(value);
    else if (typeof value === "boolean") values[key] = value;
  }
  if (row.updatedAt instanceof Date) values.revision = row.updatedAt.toISOString();
  const seo = row.seo ?? row.defaultSeo;
  if (seo?.title) values.seoTitle = seo.title;
  if (seo?.description) values.seoDescription = seo.description;
  for (const name of ["cover", "logo", "image"]) values[name] = imageReferences([row[name]]);
  values.gallery = imageReferences(row.gallery ?? []);
  values.features = (row.features ?? []).join("\n");
  values.socialLinks = (row.socialLinks ?? []).map((item: Document) => `${item.label} | ${item.url}`).join("\n");
  values.consultationTypes = (row.consultationTypes ?? []).map((item: Document) => `${item.key} | ${item.label} | ${item.durationMinutes} | ${item.active ? "active" : "inactive"}`).join("\n");
  if (row.editorial?.spotlightProjectId) values.spotlightProjectId = String(row.editorial.spotlightProjectId);
  if (row.editorial?.beforeAfter) {
    const comparison = row.editorial.beforeAfter;
    values.comparisonProjectId = String(comparison.projectId);
    values.before = imageReferences([comparison.before]);
    values.after = imageReferences([comparison.after]);
  }
  return values;
}
