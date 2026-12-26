import { Visual } from "../../components/visual";
import type { PublicProject } from "./public-data";

export function ProjectDetail({ project }: { project: PublicProject }) {
  const facts = [
    ["Property", project.propertyType], ["Location", project.location],
    ["Area", project.areaSqFt ? `${project.areaSqFt.toLocaleString("en-IN")} sq ft` : undefined],
    ["Style", project.style], ["Completion", project.completionDate],
  ];
  return <article className="public-project-detail">
    <p className="eyebrow">{project.category}{project.isDemo && " · Concept visualization"}</p>
    <h1>{project.name}</h1>
    <p className="public-detail-text">{project.detail}</p>
    <dl className="public-project-facts">{facts.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {project.image && <Visual image={project.image.src} alt={project.image.alt} sizes="90vw" className="public-project-cover" />}
    {project.gallery.length > 0 && <div className="transformation-grid">{project.gallery.map((image, index) =>
      <Visual image={image.src} alt={image.alt} key={`${image.src}-${index}`} sizes="(max-width: 680px) 90vw, 44vw" />
    )}</div>}
  </article>;
}
