import Image from "next/image";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../features/auth/config";
import { adminList, adminRecord, addCurrentMedia, editorChoices, editorValues } from "../../../../features/content/admin-data";
import { ContentEditor } from "../../../../features/content/editor";
import { contentSections, isContentSection } from "../../../../features/content/model";
import { cloudinaryConfigured } from "../../../../features/media/cloudinary";

export default async function ContentList({ params, searchParams }: {
  params: Promise<{ section: string }>; searchParams: Promise<{ saved?: string; after?: string }>;
}) {
  await requireAdminPage();
  const { section } = await params;
  if (!isContentSection(section)) notFound();
  const { saved, after } = await searchParams;
  const readonly = readAuthConfig().mode !== "standard";

  if (section === "settings") {
    const [record, choices] = await Promise.all([adminRecord(section), editorChoices()]);
    const values = editorValues(record);
    const media = await addCurrentMedia(choices.media, values);
    return <><h1>Business settings</h1>
      {saved && <p role="status" className="cms-success">Settings saved.</p>}
      <ContentEditor section={section} values={values} {...choices} media={media} canUpload={cloudinaryConfigured()} readonly={readonly} />
    </>;
  }
  const records = await adminList(section, after);
  const entries = records.slice(0, 30);
  return <>
    <div className="cms-heading"><h1>{contentSections[section].title}</h1>{!readonly && <Link href={`/admin/${section}/new`} className="cms-add">Add {section === "categories" ? "category" : section.slice(0, -1)}</Link>}</div>
    {saved && <p role="status" className="cms-success">Change saved.</p>}
    {entries.length === 0 ? <p>No records found.</p> : <ul className="content-directory">
      {entries.map(({ record: item, thumbnail, category, projectCount }) => {
        const label = String(item.title ?? item.name ?? item.displayName);
        const status = item.status ?? (section === "services" ? item.active ? "Active" : "Inactive" : section === "testimonials" ? item.published ? "Published" : "Draft" : "");
        const summary = item.shortDescription ?? item.description ?? item.content;
        const facts = [category, item.propertyType, item.location, item.rating && item.rating + "/5 stars",
          item.slug && "/" + item.slug, "Order " + item.displayOrder].filter(Boolean);
        return <li key={String(item._id)}>
          <Link href={`/admin/${section}/${item._id}`}>
            {thumbnail && <Image unoptimized src={thumbnail.src} alt="" width={112} height={84} />}
            <div className="record-info">
              <h3>{label}</h3>
              {summary && <p>{summary}</p>}
              <small>{facts.join(" · ")}</small>
            </div>
            <div className="record-state">
              {item.featured && <small>Featured</small>}
              <span data-live={status === "Published" || status === "published" || status === "Active"}>
                {status || projectCount + (projectCount === 1 ? " project" : " projects")}
              </span>
            </div>
            <ChevronRight size={17} aria-hidden />
          </Link>
        </li>;
      })}
    </ul>}
    <div className="cms-controls">
      {after && <Link className="cms-link" href={`/admin/${section}`}>First page</Link>}
      {records.length > 30 && <Link className="cms-link" href={`/admin/${section}?after=${entries.at(-1)?.record._id}`}>Next page</Link>}
    </div>
  </>;
}
