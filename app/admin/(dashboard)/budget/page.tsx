import Link from "next/link";
import { requireAdminPage } from "../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../features/auth/config";
import { formatRupees } from "../../../../features/budget/model";
import { collection, getDatabase } from "../../../../lib/db";

export default async function BudgetPackages({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdminPage();
  const packages = await collection(await getDatabase(), "budgetPackages").find().sort({ displayOrder: 1, _id: 1 }).limit(100).toArray();
  return <>
    <div className="cms-heading"><h1>Budget packages</h1>{readAuthConfig().mode === "standard" && <Link className="cms-link" href="/admin/budget/new">Add package</Link>}</div>
    {(await searchParams).saved === "1" && <p role="status" className="cms-success">Budget package saved.</p>}
    {!packages.length ? <p>No budget packages have been configured.</p> : <ul className="cms-list">
      {packages.map((item) => <li key={String(item._id)}>
        <Link href={`/admin/budget/${item._id}`}>{item.name}</Link>
        <span>{formatRupees(item.ratePerSqFt)} per sq ft · {item.active ? "Active" : "Inactive"}{item.isDemo && " · Demo pricing"}</span>
      </li>)}
    </ul>}
  </>;
}
