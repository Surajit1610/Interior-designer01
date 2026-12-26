import Link from "next/link";
import { whatsappLink } from "../../../features/content/whatsapp";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Visual } from "../../../components/visual";
import { getPublicService, getPublicWhatsApp, siteOrigin } from "../../../features/content/public-data";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const service = await getPublicService(slug);
  if (!service) return { robots: { index: false } };
  const origin = siteOrigin();
  return { title: service.seo?.title ?? service.title, description: service.seo?.description ?? service.description,
    alternates: origin ? { canonical: `${origin}/services/${slug}` } : undefined };
}
export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const service = await getPublicService((await params).slug);
  if (!service) notFound();
  const whatsapp = whatsappLink(await getPublicWhatsApp(), service.title);
  return <main className="wrap band public-project-detail">
    <Link className="text-link" href="/#services">Back to services</Link>
    <h1>{service.title}</h1><p className="public-detail-text">{service.detail}</p>
    {service.features.length > 0 && <ul>{service.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
    {service.image && <Visual image={service.image.src} alt={service.image.alt} sizes="90vw" className="public-project-cover" />}
    <Link className="text-link" href="/#contact">Start a project</Link>
    {whatsapp && <p><a className="text-link" href={whatsapp}>Enquire on WhatsApp</a></p>}
  </main>;
}
