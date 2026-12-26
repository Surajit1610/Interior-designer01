import { ObjectId } from "mongodb";
import { z } from "zod";
import { categorySchema, projectSchema, serviceSchema, settingsSchema, testimonialSchema } from "../../lib/db/schemas";
import { media } from "../../lib/db/shared";
import { localImages, type ContentSection } from "./model";

export const rawId = z.string().regex(/^[0-9a-f]{24}$/i);
export const asId = rawId.transform((value) => new ObjectId(value));
const shortText = (max: number) => z.string().trim().max(max);
const mediaValue = z.strictObject({
  key: z.string().refine((value) => rawId.safeParse(value).success || localImages.some(({ key }) => key === value)),
  alt: z.string().trim().min(1).max(250),
}).transform(({ key, alt }) => key.startsWith("/") ? { localPath: key, alt } : { assetId: new ObjectId(key), alt });

export function parseContent(section: ContentSection, form: FormData, createdAt: Date, updatedAt: Date) {
  const get = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const optional = (name: string) => get(name) || undefined;
  const checked = (name: string) => get(name) === "on";
  const number = (name: string) => get(name) === "" ? undefined : Number(get(name));
  const id = (name: string) => optional(name) ? asId.parse(get(name)) : undefined;
  const json = (name: string) => JSON.parse(get(name) || "[]") as unknown;
  const images = (name: string, max: number) => z.array(mediaValue).max(max).parse(json(name));
  const image = (name: string) => images(name, 1)[0];
  const order = { displayOrder: number("displayOrder"), createdAt, updatedAt };
  const seo = { title: optional("seoTitle"), description: optional("seoDescription") };

  switch (section) {
    case "projects": {
      const status = get("status");
      return projectSchema.parse({
        ...order, title: get("title"), slug: get("slug"), shortDescription: get("shortDescription"),
        detailedDescription: get("detailedDescription"), categoryId: id("categoryId"), propertyType: get("propertyType"),
        location: optional("location"), areaSqFt: number("areaSqFt"), style: optional("style"),
        completionDate: optional("completionDate"), cover: image("cover"), gallery: images("gallery", 30),
        featured: checked("featured"), status, isDemo: checked("isDemo"), seo,
        publishedAt: status === "published" ? updatedAt : undefined,
      });
    }
    case "categories":
      return categorySchema.parse({ ...order, name: get("name"), slug: get("slug"), description: optional("description") });
    case "services":
      return serviceSchema.parse({
        ...order, name: get("name"), slug: get("slug"), shortDescription: get("shortDescription"),
        detailedDescription: get("detailedDescription"), image: image("image"),
        features: get("features").split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        active: checked("active"), seo,
      });
    case "testimonials":
      return testimonialSchema.parse({
        ...order, displayName: get("displayName"), content: get("content"), rating: number("rating"),
        image: image("image"), projectId: id("projectId"), featured: checked("featured"),
        published: checked("published"), isDemo: checked("isDemo"),
      });
    case "settings": {
      const before = image("before");
      const after = image("after");
      const projectId = id("comparisonProjectId");
      const comparison = (before || after || projectId)
        ? z.strictObject({ before: media, after: media, projectId: z.instanceof(ObjectId) }).parse({ before, after, projectId })
        : undefined;
      const socialLinks = get("socialLinks").split(/\r?\n/).filter(Boolean).map((line) => {
        const delimiter = line.indexOf("|");
        return { label: line.slice(0, delimiter).trim(), url: line.slice(delimiter + 1).trim() };
      });
      const consultationTypes = get("consultationTypes").split(/\r?\n/).filter(Boolean).map((line) => {
        const [key, label, minutes, active] = z.tuple([shortText(100), shortText(120), z.string(), z.enum(["active", "inactive"])]).parse(line.split("|").map((value) => value.trim()));
        return { key, label, durationMinutes: Number(minutes), active: active === "active" };
      });
      return settingsSchema.parse({
        _id: "studio", name: get("name"), description: get("description"), logo: image("logo"),
        publicPhone: optional("publicPhone"), whatsappNumber: optional("whatsappNumber"), publicEmail: optional("publicEmail"),
        notificationEmail: optional("notificationEmail"), address: optional("address"), openingHours: optional("openingHours"),
        mapUrl: optional("mapUrl"), socialLinks, defaultSeo: seo, consultationTypes,
        editorial: { spotlightProjectId: id("spotlightProjectId"), beforeAfter: comparison },
        createdAt, updatedAt,
      });
    }
  }
}
