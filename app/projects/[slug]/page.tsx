import Link from "next/link";
import { whatsappLink } from "../../../features/content/whatsapp";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProjectDetail } from "../../../features/content/project-detail";
import { getPublicProject, getPublicWhatsApp, siteOrigin } from "../../../features/content/public-data";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublicProject(slug);
  if (!project) return { robots: { index: false } };
  const origin = siteOrigin();
  return { title: project.seo?.title ?? project.name, description: project.seo?.description ?? project.description,
    alternates: origin ? { canonical: `${origin}/projects/${slug}` } : undefined };
}
export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const project = await getPublicProject((await params).slug);
  if (!project) notFound();
  const whatsapp = whatsappLink(await getPublicWhatsApp(), project.name);
  return <main className="wrap band">
    <Link className="text-link" href="/projects">Back to projects</Link>
    <ProjectDetail project={project} />
    <Link className="text-link" href="/#contact">Start a project</Link>
    {whatsapp && <p><a className="text-link" href={whatsapp}>Enquire on WhatsApp</a></p>}
  </main>;
}
