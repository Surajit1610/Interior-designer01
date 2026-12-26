import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { ContentEditor } from "../../../../../features/content/editor";
import { adminRecord, addCurrentMedia, editorChoices, editorValues } from "../../../../../features/content/admin-data";
import { cloudinaryConfigured } from "../../../../../features/media/cloudinary";
import { contentSections, isContentSection } from "../../../../../features/content/model";

export default async function EditContent({ params }: { params: Promise<{ section: string; id: string }> }) {
  await requireAdminPage();
  const { section, id } = await params;
  if (!isContentSection(section) || section === "settings") notFound();
  const readonly = readAuthConfig().mode !== "standard";
  if (id === "new" && readonly) notFound();
  const [record, choices] = await Promise.all([id === "new" ? null : adminRecord(section, id), editorChoices()]);
  if (id !== "new" && !record) notFound();
  const values = editorValues(record);
  const media = await addCurrentMedia(choices.media, values);
  return <>
    <Link className="cms-link" href={`/admin/${section}`}>{contentSections[section].title}</Link>
    <div className="cms-heading"><h1>{record ? String(record.title ?? record.name ?? record.displayName) : "New record"}</h1>
      {section === "projects" && record && <Link className="cms-link" href={`/admin/projects/${id}/preview`}>Preview project</Link>}
    </div>
    <ContentEditor section={section} id={record ? id : undefined} values={values} {...choices} media={media} canUpload={cloudinaryConfigured()} readonly={readonly} />
  </>;
}
