import Link from "next/link";
import { budgetBands, consultationStatuses, leadStatuses } from "./model";
import { officeQueryString, pageSize, type OfficeQuery, type officeFilters } from "./read";

type Filters = ReturnType<typeof officeFilters>;
export function FilterBar({ kind, filters }: { kind: "leads" | "consultations"; filters: Filters }) {
  const leads = kind === "leads";
  return <form method="get" className="office-filter">
    <label>Search<input name="q" placeholder="Name, reference, contact or location" defaultValue={filters.q} maxLength={80} /></label>
    <label>Status<select name="status" defaultValue={filters.status}>
      <option value="">All statuses</option>
      {(leads ? leadStatuses : consultationStatuses).map((item) => <option key={item}>{item}</option>)}
    </select></label>
    {leads && <>
      <label>Source<select name="source" defaultValue={filters.source}><option value="">All sources</option><option value="website">Website</option><option value="manual">Manual</option></select></label>
      <label>Budget<select name="budget" defaultValue={filters.budget}><option value="">All budgets</option>
        {budgetBands.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </>}
    <label>From (IST)<input name="from" type="date" defaultValue={filters.from} /></label>
    <label>To (IST)<input name="to" type="date" defaultValue={filters.to} /></label>
    <label>{leads ? "Created" : "Requested date"}<select name="sort" defaultValue={filters.direction === 1 ? "oldest" : "newest"}>
      <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
    </select></label>
    {leads && <label className="office-check"><input type="checkbox" name="archived" value="1" defaultChecked={filters.archived} /> Archived leads</label>}
    <div><button className="office-filter-button" type="submit">Apply filters</button> <Link className="cms-link" href={`/admin/${kind}`}>Clear</Link></div>
  </form>;
}

export function OfficePagination({ path, page, count, query = {} }: {
  path: string; page: number; count: number; query?: Record<string, string | string[] | undefined>;
}) {
  const href = (number: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (typeof value === "string" && key !== "page" && key !== "saved") params.set(key, value);
    if (number > 1) params.set("page", String(number));
    return params.size ? `${path}?${params}` : path;
  };
  return <nav aria-label="Pagination" className="cms-controls">
    {page > 1 && <Link className="cms-link" href={href(page - 1)}>Previous page</Link>}
    {count > pageSize && page < 500 && <Link className="cms-link" href={href(page + 1)}>Next page</Link>}
  </nav>;
}

export function CursorPagination({ path, previous, next, query }: {
  path: string; previous?: string; next?: string; query: OfficeQuery;
}) {
  if (!previous && !next && !query.cursor) return null;
  return <nav aria-label="Pagination" className="cms-controls">
    {query.cursor && <Link className="cms-link" href={path + officeQueryString(query)}>First page</Link>}
    {previous && <Link className="cms-link" href={path + officeQueryString(query, previous)}>Previous page</Link>}
    {next && <Link className="cms-link" href={path + officeQueryString(query, next)}>Next page</Link>}
  </nav>;
}
