import { deleteUpload, mediaError } from "../../../../../features/media/requests";
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { return await deleteUpload(request, (await params).id); } catch (error) { return mediaError(error); }
}
