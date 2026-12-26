import Link from "next/link";
import { requireAdminPage } from "../../../../features/auth/authorization";
import { CursorPagination, FilterBar } from "../../../../features/office/admin-view";
import { listConsultations, officeFilters } from "../../../../features/office/read";
import { formatIndia } from "../../../../features/office/time";
import { getDatabase } from "../../../../lib/db";

export default async function ConsultationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  const query = await searchParams;
  const filters = officeFilters(query);
  const rows = await listConsultations(await getDatabase(), filters);
  return <>
    <h1>Consultations</h1>
    <FilterBar kind="consultations" filters={filters} />
    {filters.range.error ? <p role="alert">{filters.range.error}</p> : !rows.items.length ? <p>No consultations match these filters.</p> : <div className="office-table-wrap">
      <table className="office-table"><caption className="sr-only">Consultation results</caption>
        <thead><tr><th scope="col">Request</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Requested (IST)</th><th scope="col">Confirmed (IST)</th></tr></thead>
        <tbody>{rows.items.map((row) => <tr key={String(row._id)}>
          <td><Link href={`/admin/consultations/${row._id}`}>{row.name}</Link><small>{row.reference}</small></td>
          <td>{row.typeLabel}</td><td>{row.status}</td><td>{formatIndia(row.requestedStartAt)}</td><td>{formatIndia(row.confirmedStartAt)}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    <CursorPagination path="/admin/consultations" previous={rows.previous} next={rows.next} query={query} />
  </>;
}
