import { AdminAccessError, requireAdmin } from "../../../../features/auth/authorization";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    return Response.json({ user: await requireAdmin(request.headers) }, { headers });
  } catch (error) {
    const status = error instanceof AdminAccessError ? error.status : 503;
    return Response.json({ message: "Admin session is unavailable." }, { status, headers });
  }
}
