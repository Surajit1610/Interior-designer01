export class MediaError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
export const uploadLimit = 4_000_000;
export function imageFormat(buffer: Buffer) {
  if (buffer.length < 12) return undefined;
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return "jpg";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
}

export async function readImage(request: Request) {
  if ((Number(request.headers.get("content-length")) || 0) > uploadLimit) throw new MediaError(413, "Choose an image smaller than 4 MB.");
  const reader = request.body?.getReader();
  if (!reader) throw new MediaError(400, "An image is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > uploadLimit) {
        await reader.cancel();
        throw new MediaError(413, "Choose an image smaller than 4 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const image = Buffer.concat(chunks, size);
  if (!imageFormat(image)) throw new MediaError(415, "Choose a JPEG, PNG, or WebP image.");
  return image;
}
