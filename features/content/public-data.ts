import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import type { Db } from "mongodb";
import { getDatabase, collection } from "../../lib/db";
import { slug } from "../../lib/db/shared";
import type { BusinessDocument } from "../../lib/db/collections";
import { projects as sampleProjects, services as sampleServices, studio } from "../../data/studio";
import { contentTag, type DisplayImage, type PublicServiceCard } from "./model";

type ImageSource = NonNullable<BusinessDocument<"projects">["cover"]>;
type Project = BusinessDocument<"projects">;
const settingsProjection = { _id: 0, name: 1, description: 1, publicEmail: 1, publicPhone: 1,
  whatsappNumber: 1, address: 1, openingHours: 1, socialLinks: 1, mapUrl: 1, logo: 1, defaultSeo: 1, editorial: 1 } as const;
const projectCardProjection = { slug: 1, title: 1, categoryId: 1, shortDescription: 1, cover: 1, isDemo: 1, propertyType: 1 } as const;
const homeProjectProjection = { ...projectCardProjection, "gallery": { $slice: 1 } } as const;
type ProjectCardRecord = Pick<Project, keyof typeof projectCardProjection> & Partial<Project>;

function displayProjectCard(project: ProjectCardRecord, category: string, resolve: Awaited<ReturnType<typeof imageResolver>>) {
  return { slug: project.slug, name: project.title, category, description: project.shortDescription,
    image: resolve(project.cover), isDemo: project.isDemo, gallery: (project.gallery ?? []).flatMap((image) => {
      const view = resolve(image);
      return view ? [view] : [];
    }) };
}
const sampleImage = (name: string, alt: string): DisplayImage => ({ src: `/images/${name}.webp`, alt });
const placeholder = sampleImage("ivory", "Curved linen sofa");

export function databaseContentEnabled() {
  return Boolean(process.env.MONGODB_URI || process.env.MONGODB_DB_NAME);
}
export function siteOrigin() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "");
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.origin;
  } catch { /* An unconfigured preview has no absolute canonical origin. */ }
}

export async function imageResolver(db: Db, references: (ImageSource | undefined)[]) {
  const assetIds = new Map(references.flatMap((image) => image && "assetId" in image ? [[image.assetId.toHexString(), image.assetId]] : []));
  const assets = assetIds.size ? await collection(db, "mediaAssets").find(
    { _id: { $in: [...assetIds.values()] }, state: "ready" },
    { projection: { _id: 1, secureUrl: 1 } },
  ).limit(assetIds.size).toArray() : [];
  const urls = new Map(assets.map((asset) => [asset._id.toHexString(), asset.secureUrl]));
  return (image?: ImageSource): DisplayImage | undefined => {
    if (!image) return undefined;
    const src = "localPath" in image ? image.localPath : urls.get(image.assetId.toHexString());
    return src ? { src, alt: image.alt } : undefined;
  };
}

function displayProject(project: Project, category: string, resolve: Awaited<ReturnType<typeof imageResolver>>) {
  return {
    slug: project.slug, name: project.title, category, description: project.shortDescription,
    detail: project.detailedDescription, image: resolve(project.cover), gallery: project.gallery.flatMap((image) => {
      const view = resolve(image);
      return view ? [view] : [];
    }),
    isDemo: project.isDemo, location: project.location, propertyType: project.propertyType,
    areaSqFt: project.areaSqFt, style: project.style, completionDate: project.completionDate, seo: project.seo,
  };
}
export type PublicProject = ReturnType<typeof displayProject>;

const sampleCards: PublicProject[] = sampleProjects.map((project) => ({
  slug: project.slug, name: project.name, category: project.category, description: project.description,
  detail: project.description, image: sampleImage(project.image, project.alt), gallery: [], isDemo: true,
  location: undefined, propertyType: project.slug === "atelier" ? "Commercial" : "Residential",
  areaSqFt: undefined, style: undefined, completionDate: undefined, seo: undefined,
}));
const sampleRows: PublicServiceCard[] = sampleServices.map((service, index) => ({
  slug: ["residential-interior-design", "commercial-interior-design", "space-planning-renovation", "furniture-material-selection", "design-consultation"][index],
  title: service.title, description: service.description, image: sampleImage(service.image, service.alt), isDemo: true,
}));
const fallback = {
  projects: sampleCards, services: sampleRows,
  spotlight: sampleCards[2],
  comparison: {
    project: sampleCards[0],
    before: sampleImage("ivory-before", "Vacant Ivory Residence concept with bare floors and unfinished plaster columns"),
    after: sampleCards[0].image ?? placeholder,
  },
  settings: { name: studio.name, description: studio.intro, publicEmail: undefined as string | undefined,
    publicPhone: undefined as string | undefined, whatsappNumber: undefined as string | undefined,
    address: undefined as string | undefined, openingHours: undefined as string | undefined,
    socialLinks: [] as { label: string; url: string }[], mapUrl: undefined as string | undefined,
    logo: undefined as DisplayImage | undefined, seo: undefined as { title?: string; description?: string } | undefined },
  testimonials: [] as { name: string; content: string; isDemo: boolean; rating?: number; image?: DisplayImage; project?: { slug: string; title: string } }[],
};

const publicCache = { tags: [contentTag], revalidate: 120 };
function cachePublic<Args extends unknown[], Result>(loader: (...args: Args) => Promise<Result>, key: string) {
  return (...args: Args) => {
    const scope = createHash("sha256").update(JSON.stringify([process.env.MONGODB_URI, process.env.MONGODB_DB_NAME])).digest("hex");
    return unstable_cache(loader, [key, scope], publicCache)(...args);
  };
}

const loadHome = cachePublic(async () => {
  const db = await getDatabase();
  const [projects, services, testimonials, settings] = await Promise.all([
    collection(db, "projects").find({ status: "published" }, { projection: projectCardProjection }).sort({ featured: -1, displayOrder: 1, _id: 1 }).limit(12).toArray(),
    collection(db, "services").find({ active: true }, { projection: { slug: 1, name: 1, shortDescription: 1, image: 1 } }).sort({ displayOrder: 1, _id: 1 }).limit(25).toArray(),
    collection(db, "testimonials").find({ published: true }, { projection: { displayName: 1, content: 1, isDemo: 1, rating: 1, image: 1, projectId: 1 } }).sort({ featured: -1, displayOrder: 1, _id: 1 }).limit(12).toArray(),
    collection(db, "businessSettings").findOne({ _id: "studio" }, { projection: settingsProjection }),
  ]);
  const projectIds = [
    settings?.editorial?.spotlightProjectId, settings?.editorial?.beforeAfter?.projectId,
    ...testimonials.map((item) => item.projectId),
  ].flatMap((id) => id ? [id] : []);
  const editorial = projectIds.length
    ? await collection(db, "projects").find({ _id: { $in: projectIds }, status: "published" }, { projection: homeProjectProjection }).limit(projectIds.length).toArray() : [];
  const matched = new Map(editorial.map((project) => [project._id.toHexString(), project]));
  const all = [...projects, ...editorial];
  const categories = await collection(db, "projectCategories").find(
    { _id: { $in: all.map((project) => project.categoryId) } }, { projection: { name: 1 } },
  ).limit(Math.max(1, all.length)).toArray();
  const categoryNames = new Map(categories.map((category) => [category._id.toHexString(), category.name]));
  const beforeAfter = settings?.editorial?.beforeAfter;
  const resolve = await imageResolver(db, [
    ...all.flatMap((project) => [project.cover, ...(project.gallery ?? [])]), ...services.map((item) => item.image),
    ...testimonials.map((item) => item.image), settings?.logo, beforeAfter?.before, beforeAfter?.after,
  ]);
  const card = (project: ProjectCardRecord) => displayProjectCard(project, categoryNames.get(project.categoryId.toHexString()) ?? project.propertyType, resolve);
  const spotlight = settings?.editorial?.spotlightProjectId && matched.get(settings.editorial.spotlightProjectId.toHexString());
  const compared = beforeAfter && matched.get(beforeAfter.projectId.toHexString());
  const beforeImage = resolve(beforeAfter?.before);
  const afterImage = resolve(beforeAfter?.after);
  return {
    projects: projects.map(card),
    services: services.map((item) => ({ slug: item.slug, title: item.name, description: item.shortDescription, image: resolve(item.image),
      isDemo: item.image !== undefined && "localPath" in item.image })),
    settings: {
      name: settings?.name ?? studio.name, description: settings?.description ?? studio.intro, publicEmail: settings?.publicEmail,
      publicPhone: settings?.publicPhone, whatsappNumber: settings?.whatsappNumber, address: settings?.address,
      openingHours: settings?.openingHours, socialLinks: settings?.socialLinks ?? [], mapUrl: settings?.mapUrl,
      logo: resolve(settings?.logo), seo: settings?.defaultSeo,
    },
    spotlight: spotlight ? card(spotlight) : undefined,
    comparison: compared && beforeImage && afterImage ? { project: card(compared), before: beforeImage, after: afterImage } : undefined,
    testimonials: testimonials.map((item) => {
      const related = item.projectId && matched.get(item.projectId.toHexString());
      return { name: item.displayName, content: item.content, isDemo: item.isDemo, rating: item.rating, image: resolve(item.image),
        project: related ? { slug: related.slug, title: related.title } : undefined };
    }),
  };
}, "forma-home-v2");

export async function getHomeContent() {
  return databaseContentEnabled() ? loadHome() : fallback;
}

const projectsPage = cachePublic(async (categorySlug: string, page: number) => {
  const db = await getDatabase();
  const categories = await collection(db, "projectCategories").find({}, { projection: { name: 1, slug: 1 } }).sort({ displayOrder: 1, _id: 1 }).limit(100).toArray();
  const category = categorySlug ? categories.find((item) => item.slug === categorySlug) : undefined;
  const matches = categorySlug && !category ? [] : await collection(db, "projects").find({
    status: "published", ...(category ? { categoryId: category._id } : {}),
  }, { projection: projectCardProjection }).sort(category ? { displayOrder: 1, _id: 1 } : { featured: -1, displayOrder: 1, _id: 1 }).skip((page - 1) * 12).limit(13).toArray();
  const resolve = await imageResolver(db, matches.map((project) => project.cover));
  return {
    categories: categories.map(({ name, slug }) => ({ name, slug })), hasNext: matches.length > 12,
    projects: matches.slice(0, 12).map((project) => displayProjectCard(
      project, categories.find((item) => item._id.equals(project.categoryId))?.name ?? project.propertyType, resolve,
    )),
  };
}, "forma-project-list-v2");

export async function listPublicProjects(category: string, page: number) {
  if (!databaseContentEnabled()) return { projects: sampleCards, categories: [], hasNext: false };
  return projectsPage(category, page);
}

const projectDetail = cachePublic(async (value: string) => {
  const db = await getDatabase();
  const project = await collection(db, "projects").findOne({ slug: value, status: "published" });
  return project ? displayProjectRecord(db, project) : null;
}, "forma-project-detail-v1");

export async function displayProjectRecord(db: Db, project: Project) {
  const [category, resolve] = await Promise.all([
    collection(db, "projectCategories").findOne({ _id: project.categoryId }),
    imageResolver(db, [project.cover, ...project.gallery]),
  ]);
  return displayProject(project, category?.name ?? project.propertyType, resolve);
}

export async function getPublicProject(value: string) {
  if (!slug.safeParse(value).success) return null;
  return databaseContentEnabled() ? projectDetail(value) : sampleCards.find((item) => item.slug === value) ?? null;
}

const serviceDetail = cachePublic(async (value: string) => {
  const db = await getDatabase();
  const service = await collection(db, "services").findOne({ slug: value, active: true }, { projection: { name: 1, shortDescription: 1, detailedDescription: 1, image: 1, features: 1, seo: 1 } });
  if (!service) return null;
  const resolve = await imageResolver(db, [service.image]);
  return { title: service.name, description: service.shortDescription, detail: service.detailedDescription, image: resolve(service.image),
    features: service.features, seo: service.seo };
}, "forma-service-detail-v1");

export async function getPublicService(value: string) {
  if (!slug.safeParse(value).success) return null;
  if (databaseContentEnabled()) return serviceDetail(value);
  const service = sampleRows.find((item) => item.slug === value);
  return service ? { ...service, detail: service.description, features: [], seo: undefined } : null;
}

const sitemapContent = cachePublic(async () => {
  const db = await getDatabase();
  const [projects, services] = await Promise.all([
    collection(db, "projects").find({ status: "published" }, { projection: { slug: 1, updatedAt: 1 } }).sort({ _id: 1 }).limit(5000).toArray(),
    collection(db, "services").find({ active: true }, { projection: { slug: 1, updatedAt: 1 } }).sort({ _id: 1 }).limit(1000).toArray(),
  ]);
  return [...projects.map((item) => ({ path: `/projects/${item.slug}`, updatedAt: item.updatedAt.toISOString() })),
    ...services.map((item) => ({ path: `/services/${item.slug}`, updatedAt: item.updatedAt.toISOString() }))];
}, "forma-sitemap-v1");

export async function getPublicSitemap() {
  return databaseContentEnabled() ? sitemapContent() : [
    ...sampleCards.map(({ slug }) => ({ path: `/projects/${slug}`, updatedAt: undefined })),
    ...sampleRows.map(({ slug }) => ({ path: `/services/${slug}`, updatedAt: undefined })),
  ];
}

const loadWhatsApp = cachePublic(async () => {
  const settings = await collection(await getDatabase(), "businessSettings").findOne(
    { _id: "studio" }, { projection: { _id: 0, whatsappNumber: 1 } },
  );
  return settings?.whatsappNumber ?? null;
}, "forma-whatsapp-v1");

export async function getPublicWhatsApp() {
  return databaseContentEnabled() ? (await loadWhatsApp()) ?? undefined : undefined;
}
