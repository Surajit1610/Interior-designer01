import { mediaError, reserveUpload } from "../../../../../features/media/requests";
export async function POST(request: Request) {
  try { return await reserveUpload(request); } catch (error) { return mediaError(error); }
}
