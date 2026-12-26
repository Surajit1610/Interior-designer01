import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteOrigin } from "../features/content/public-data";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const origin = siteOrigin();
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }, sitemap: origin ? origin + "/sitemap.xml" : undefined };
}
