import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdminPage } from "../../../../../../features/auth/authorization";
import { rawId } from "../../../../../../features/content/input";
import { displayProjectRecord } from "../../../../../../features/content/public-data";
import { ProjectDetail } from "../../../../../../features/content/project-detail";
import { collection, getDatabase } from "../../../../../../lib/db";

export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const parsed = rawId.safeParse((await params).id);
  if (!parsed.success) notFound();
  const db = await getDatabase();
  const row = await collection(db, "projects").findOne({ _id: new ObjectId(parsed.data) });
  if (!row) notFound();
  return <>
    <Link className="cms-link" href={`/admin/projects/${parsed.data}`}>Back to editor</Link>
    <p className="eyebrow">Private preview · {row.status}</p>
    <ProjectDetail project={await displayProjectRecord(db, row)} />
  </>;
}
