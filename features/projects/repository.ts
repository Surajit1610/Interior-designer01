import type { Db, ObjectId } from "mongodb";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { paginationLimit } from "../../lib/db/shared";

type ProjectCard = Pick<BusinessDocument<"projects">,
  "slug" | "title" | "shortDescription" | "categoryId" | "cover" | "featured" | "isDemo"
>;

export async function listPublishedProjectCards(db: Db, options: { categoryId?: ObjectId; limit?: number } = {}) {
  const { categoryId, limit } = options;
  return collection(db, "projects").find({ status: "published", ...(categoryId ? { categoryId } : {}) })
    .project<ProjectCard>({
      _id: 0, slug: 1, title: 1, shortDescription: 1, categoryId: 1, cover: 1, featured: 1, isDemo: 1,
    })
    .sort(categoryId
      ? { displayOrder: 1, _id: 1 }
      : { featured: -1, displayOrder: 1, _id: 1 })
    .limit(paginationLimit(limit))
    .toArray();
}
