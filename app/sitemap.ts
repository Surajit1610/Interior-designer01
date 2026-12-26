import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicSitemap, siteOrigin } from "../features/content/public-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = siteOrigin();
  if (!origin) return [];
  const pages = await getPublicSitemap();
  return [{ url: origin }, { url: origin + "/projects" },
    ...pages.map((item) => ({ url: origin + item.path, lastModified: item.updatedAt }))];
}
