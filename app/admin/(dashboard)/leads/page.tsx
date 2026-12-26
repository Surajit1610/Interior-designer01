import Link from "next/link";
import { requireAdminPage } from "../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../features/auth/config";
import { CursorPagination, FilterBar } from "../../../../features/office/admin-view";
import { budgetBands } from "../../../../features/office/model";
import { listLeads, officeFilters, officeQueryString } from "../../../../features/office/read";
import { formatIndia } from "../../../../features/office/time";
import { getDatabase } from "../../../../lib/db";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const query = await searchParams;
  const filters = officeFilters(query);
  const leads = await listLeads(await getDatabase(), filters);
  return <>
    <div className="cms-heading"><h1>Leads</h1>{readAuthConfig().mode === "standard" && <Link className="cms-link" href="/admin/leads/new">Add lead</Link>}</div>
    {query.saved === "1" && <p className="cms-success" role="status">Lead saved.</p>}
    <FilterBar kind="leads" filters={filters} />
    {readAuthConfig().mode === "standard" && !filters.range.error && <a className="cms-link" href={"/api/admin/leads/export" + officeQueryString(query)}>Export filtered leads as CSV</a>}
    {filters.range.error ? <p role="alert">{filters.range.error}</p> : !leads.items.length ? <p>No leads match these filters.</p> : <div className="office-table-wrap">
      <table className="office-table"><caption className="sr-only">Lead results</caption>
        <thead><tr><th scope="col">Lead</th><th scope="col">Status</th><th scope="col">Budget</th><th scope="col">Follow-up</th><th scope="col">Created</th></tr></thead>
        <tbody>{leads.items.map((lead) => <tr key={String(lead._id)}>
          <td><Link href={`/admin/leads/${lead._id}`}>{lead.name}</Link><small>{lead.reference}</small></td>
          <td>{lead.status}</td><td>{budgetBands.find(([key]) => key === lead.budgetBand)?.[1] ?? lead.budgetBand}</td>
          <td>{formatIndia(lead.followUpAt)}{lead.followUpAt && lead.followUpAt <= new Date() && <small>Due</small>}</td><td>{formatIndia(lead.createdAt)}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    <CursorPagination path="/admin/leads" previous={leads.previous} next={leads.next} query={query} />
  </>;
}
