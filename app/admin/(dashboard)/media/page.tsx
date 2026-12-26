import Image from "next/image";
import Link from "next/link";
import { ObjectId } from "mongodb";
import { getDatabase } from "../../../../lib/db";
import { requireAdminPage } from "../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../features/auth/config";
import { rawId } from "../../../../features/content/input";
import { DeleteMedia } from "../../../../features/media/delete-button";
import { cloudinaryConfigured } from "../../../../features/media/cloudinary";

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  await requireAdminPage();
  const db = await getDatabase();
  const canDelete = readAuthConfig().mode === "standard" && cloudinaryConfigured();
  const after = rawId.safeParse((await searchParams).after);
  const now = new Date();
  const records = await db.collection("mediaAssets").find({
    ...(after.success ? { _id: { $gt: new ObjectId(after.data) } } : {}),
    $or: [{ state: { $in: ["ready", "deleting"] } }, { state: "reserved", expiresAt: { $lte: now } }],
  }).sort({ _id: 1 }).limit(61).toArray();
  const images = records.slice(0, 60);
  return <><h1>Media library</h1>
    {images.length === 0 && <p>Upload images from a content editor to populate the media library.</p>}
    <ul className="cms-list">{images.map((image) => <li key={String(image._id)}>
      {image.secureUrl && <Image src={image.secureUrl} width={72} height={54} alt="" unoptimized className="cms-thumb" />}
      <span>{image.publicId} · {image.state} · {image.referenceCount} references</span>
      {canDelete && image.referenceCount === 0 && <DeleteMedia id={String(image._id)} />}
    </li>)}</ul>
    <div className="cms-controls">
      {after.success && <Link className="cms-link" href="/admin/media">First page</Link>}
      {records.length > 60 && <Link className="cms-link" href={`/admin/media?after=${images.at(-1)?._id}`}>Next page</Link>}
    </div>
  </>;
}
