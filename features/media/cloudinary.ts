import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { uploadLimit } from "./image-input";

const config = z.object({
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-z0-9_-]{1,64}$/i),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});
export function cloudinaryConfigured() {
  return config.safeParse(process.env).success;
}
function provider() {
  const env = config.safeParse(process.env);
  if (!env.success) throw new Error("Cloudinary is not configured.");
  cloudinary.config({
    cloud_name: env.data.CLOUDINARY_CLOUD_NAME, api_key: env.data.CLOUDINARY_API_KEY,
    api_secret: env.data.CLOUDINARY_API_SECRET, secure: true,
  });
  return cloudinary;
}

const resultSchema = z.object({
  public_id: z.string(), asset_id: z.string().min(1), secure_url: z.url(),
  width: z.number().int().min(1).max(20_000), height: z.number().int().min(1).max(20_000),
  format: z.enum(["jpg", "jpeg", "png", "webp"]), bytes: z.number().int().min(1).max(uploadLimit),
  resource_type: z.literal("image"),
});
export async function uploadImage(publicId: string, buffer: Buffer) {
  const result = await new Promise<unknown>((resolve, reject) => {
    const stream = provider().uploader.upload_stream({
      public_id: publicId, overwrite: false, resource_type: "image", type: "upload",
      allowed_formats: ["jpg", "jpeg", "png", "webp"], timeout: 25_000,
    }, (error, image) => error ? reject(error) : resolve(image));
    stream.on("error", reject);
    stream.end(buffer);
  });
  const image = resultSchema.parse(result);
  const url = new URL(image.secure_url);
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (image.public_id !== publicId || url.protocol !== "https:" || url.hostname !== "res.cloudinary.com"
    || !url.pathname.startsWith(`/${cloud}/image/upload/`)) throw new Error("Unexpected upload metadata.");
  return {
    providerAssetId: image.asset_id, secureUrl: image.secure_url, width: image.width,
    height: image.height, format: image.format, byteSize: image.bytes,
  };
}

export async function destroyImage(publicId: string) {
  const options = { resource_type: "image" as const, type: "upload" as const, invalidate: true, timeout: 25_000 };
  const result = await provider().uploader.destroy(publicId, options);
  if (result.result !== "ok" && result.result !== "not found") throw new Error("Cloudinary did not confirm deletion.");
}
