import { AdminAccessError, requireAdmin } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { leadExport } from "../../../../../features/office/export";
import { officeFilters } from "../../../../../features/office/read";
import { getDatabase } from "../../../../../lib/db";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  try {
    await requireAdmin(request.headers);
    if (readAuthConfig().mode !== "standard") throw new AdminAccessError(403);
  } catch (error) {
    if (error instanceof AdminAccessError) {
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    throw error;
  }

  const params = new URL(request.url).searchParams;
  const query = Object.fromEntries(Array.from(new Set(params.keys()), (key) => {
    const values = params.getAll(key);
    return [key, values.length === 1 ? values[0] : values];
  }));
  const filters = officeFilters(query);
  if (filters.range.error) return Response.json({ error: filters.range.error }, { status: 400, headers });
  return new Response(leadExport(await getDatabase(), filters), {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="forma-leads.csv"' },
  });
}
