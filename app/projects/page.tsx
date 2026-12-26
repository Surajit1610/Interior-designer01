import Link from "next/link";
import type { Metadata } from "next";
import { Visual } from "../../components/visual";
import { listPublicProjects, siteOrigin } from "../../features/content/public-data";

export function generateMetadata(): Metadata {
  const origin = siteOrigin();
  return { title: "Projects | FORMA Studio", alternates: origin ? { canonical: origin + "/projects" } : undefined };
}

export default async function Projects({ searchParams }: { searchParams: Promise<{ category?: string; page?: string }> }) {
  const input = await searchParams;
  const category = typeof input.category === "string" && /^[a-z0-9-]{1,100}$/.test(input.category) ? input.category : "";
  const number = Number(input.page);
  const page = Number.isInteger(number) && number > 0 ? Math.min(number, 500) : 1;
  const { projects, categories, hasNext } = await listPublicProjects(category, page);
  const link = (category: string, page = 1) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (page > 1) params.set("page", String(page));
    return params.size ? `/projects?${params}` : "/projects";
  };

  return <main className="wrap band public-project-detail">
    <Link className="text-link" href="/">Back to FORMA Studio</Link>
    <h1>Projects</h1>
    {categories.length > 0 && <nav className="public-project-filters" aria-label="Project categories">
      <Link href="/projects" aria-current={category === "" ? "page" : undefined}>All projects</Link>
      {categories.map((item) => <Link key={item.slug} href={link(item.slug)} aria-current={item.slug === category ? "page" : undefined}>{item.name}</Link>)}
    </nav>}
    {projects.length === 0 ? <p>No published projects in this category.</p> : <div className="public-portfolio">
      {projects.map((project) => <Link key={project.slug} href={`/projects/${project.slug}`}>
        {project.image && <Visual image={project.image.src} alt={project.image.alt} sizes="(max-width: 680px) 90vw, 30vw" />}
        <div className="project-caption"><div><p className="project-category">{project.category}</p><h3>{project.name}</h3></div></div>
      </Link>)}
    </div>}
    <nav className="public-project-filters" aria-label="Pagination">
      {page > 1 && <Link href={link(category, page - 1)}>Previous page</Link>}
      {hasNext && page < 500 && <Link href={link(category, page + 1)}>Next page</Link>}
    </nav>
  </main>;
}
