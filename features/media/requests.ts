import "server-only";
import { ObjectId } from "mongodb";
import { readAuthConfig } from "../auth/config";
import { AdminAccessError, requireAdminWrite } from "../auth/authorization";
import { getDatabase } from "../../lib/db";
import { enforceRequestLimits } from "../office/idempotency";
import { OfficeError } from "../office/input";
import { rawId } from "../content/input";
import { cloudinaryConfigured, destroyImage, uploadImage } from "./cloudinary";
import { MediaError, readImage, uploadLimit } from "./image-input";

export function mediaResponse(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
export async function mediaRequest(request: Request) {
  const user = await requireAdminWrite(request.headers);
  if (request.headers.get("origin") !== readAuthConfig().origin) throw new AdminAccessError(403);
  if (!cloudinaryConfigured()) throw new MediaError(503, "Cloudinary is not configured.");
  const db = await getDatabase();
  await enforceRequestLimits(db, "media", [["admin", user.id, 60]]);
  return { user, db };
}

export function mediaError(error: unknown) {
  if (error instanceof MediaError || error instanceof AdminAccessError) return mediaResponse({ message: error.message }, error.status);
  if (error instanceof OfficeError) return mediaResponse({ message: error.message }, 429);
  return mediaResponse({ message: "Media operation failed. Check Cloudinary configuration or try again." }, 502);
}

export async function reserveUpload(request: Request) {
  const { user, db } = await mediaRequest(request);
  const now = new Date();
  const _id = new ObjectId();
  await db.collection("mediaAssets").insertOne({
    _id, ownerUserId: user.id, state: "reserved", publicId: `forma/${_id.toHexString()}`,
    expiresAt: new Date(now.getTime() + 60 * 60_000), referenceCount: 0, createdAt: now, updatedAt: now,
  });
  return mediaResponse({ id: _id.toHexString(), limit: uploadLimit }, 201);
}

export async function completeUpload(request: Request) {
  const { user, db } = await mediaRequest(request);
  const id = rawId.safeParse(request.headers.get("x-upload-id"));
  if (!id.success) throw new MediaError(400, "Invalid upload reservation.");
  const _id = new ObjectId(id.data);
  const assets = db.collection("mediaAssets");
  const lookup = { _id, ownerUserId: user.id };
  if (!await assets.findOne({ ...lookup, state: "reserved", uploadStartedAt: { $exists: false }, expiresAt: { $gt: new Date() } })) {
    throw new MediaError(409, "This upload reservation is no longer available.");
  }

  const buffer = await readImage(request);
  const now = new Date();
  const asset = await assets.findOneAndUpdate(
    { ...lookup, state: "reserved", expiresAt: { $gt: now }, uploadStartedAt: { $exists: false } },
    { $set: { uploadStartedAt: now, expiresAt: new Date(now.getTime() + 60 * 60_000) } },
    { returnDocument: "after" },
  );
  if (!asset) throw new MediaError(409, "This upload reservation is no longer available.");
  const details = await uploadImage(asset.publicId, buffer);
  const updated = await assets.updateOne(
    { ...lookup, state: "reserved" },
    { $set: { ...details, state: "ready", updatedAt: new Date(), expiresAt: new Date(Date.now() + 7 * 86400_000) }, $unset: { uploadStartedAt: "" } },
  );
  if (!updated.modifiedCount) throw new MediaError(409, "This upload could not be finalized.");
  return mediaResponse({ key: id.data, src: details.secureUrl, label: id.data }, 201);
}

export async function deleteUpload(request: Request, value: string) {
  const { db } = await mediaRequest(request);
  const id = rawId.safeParse(value);
  if (!id.success) throw new MediaError(404, "Media not found.");
  const assets = db.collection("mediaAssets");
  const _id = new ObjectId(id.data);
  const now = new Date();
  const image = await assets.findOneAndUpdate(
    { _id, referenceCount: 0, $or: [{ state: { $in: ["ready", "deleting"] } }, { state: "reserved", expiresAt: { $lte: now } }] },
    { $set: { state: "deleting", updatedAt: now } }, { returnDocument: "after" },
  );
  if (!image) {
    const current = await assets.findOne({ _id }, { projection: { state: 1 } });
    if (current?.state === "deleted") return mediaResponse({ deleted: true });
    throw new MediaError(current ? 409 : 404, current ? "The asset is still referenced or has an active upload." : "Media not found.");
  }
  await destroyImage(image.publicId);
  await assets.updateOne({ _id, state: "deleting" }, { $set: { state: "deleted", updatedAt: new Date() }, $unset: { expiresAt: "", secureUrl: "" } });
  return mediaResponse({ deleted: true });
}
