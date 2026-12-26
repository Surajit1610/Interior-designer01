import { completeUpload, mediaError } from "../../../../../features/media/requests";
export async function POST(request: Request) {
  try { return await completeUpload(request); } catch (error) { return mediaError(error); }
}
