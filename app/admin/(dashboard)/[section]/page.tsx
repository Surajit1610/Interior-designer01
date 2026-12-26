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
    <div className="cms-heading"><h1>{contentSections[section].title}</h1>{!readonly && <Link className="cms-link" href={`/admin/${section}/new`}>Add record</Link>}</div>
    {saved && <p role="status" className="cms-success">Change saved.</p>}
    {entries.length === 0 ? <p>No records found.</p> : <ul className="cms-list">
      {entries.map((item) => {
        const label = String(item.title ?? item.name ?? item.displayName);
        const status = item.status ?? (section === "services" ? item.active ? "Active" : "Inactive" : section === "testimonials" ? item.published ? "Published" : "Draft" : "");
        return <li key={String(item._id)}><Link href={`/admin/${section}/${item._id}`}>{label}</Link>{status && <span>{status}</span>}</li>;
      })}
    </ul>}
    <div className="cms-controls">
      {after && <Link className="cms-link" href={`/admin/${section}`}>First page</Link>}
      {records.length > 30 && <Link className="cms-link" href={`/admin/${section}?after=${entries.at(-1)?._id}`}>Next page</Link>}
    </div>
  </>;
}
