import Link from "next/link";
import { Card, CardContent, CardHeader } from "../../../components/ui/card";
import { dashboardOverview } from "../../../features/analytics/read";
import { EnquiryTrend } from "../../../features/analytics/trend";
import { requireAdminPage } from "../../../features/auth/authorization";
import { overviewRange } from "../../../features/office/range";
import { formatIndia } from "../../../features/office/time";
import { getDatabase } from "../../../lib/db";

function MetricGrid({ items }: { items: [string, number | string][] }) {
  return <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {items.map(([label, value]) => <div key={label} className="rounded-lg border border-stone-200 bg-white p-4">
      <dt className="text-sm text-stone-600">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>)}
  </dl>;
}

function Breakdown({ title, rows, total }: { title: string; rows: { name: string; count: number }[]; total: number }) {
  return <Card>
    <CardHeader><h3>{title}</h3></CardHeader>
    <CardContent>{total === 0 ? <p>No enquiries in this date range.</p> : <ul className="space-y-3">
      {rows.map(({ name, count }) => <li key={name}>
        <div className="mb-1 flex justify-between gap-3 text-sm"><span className="break-all capitalize">{name}</span><span>{count}</span></div>
        <div aria-hidden className="h-1.5 rounded-full bg-stone-100">
          <div className="h-full rounded-full bg-stone-600" style={{ width: (count / total) * 100 + "%" }} />
        </div>
      </li>)}
    </ul>}</CardContent>
  </Card>;
}

function Activity({ title, path, empty, items }: {
  title: string; path: string; empty: string;
  items: { id: string; reference: string; name: string; date?: Date; status?: string }[];
}) {
  return <Card>
    <CardHeader><h3>{title}</h3></CardHeader>
    <CardContent>{items.length === 0 ? <p>{empty}</p> : <ul className="divide-y divide-stone-200">
      {items.map(({ id, name, reference, date, status }) => <li key={id} className="py-2 first:pt-0">
        <Link className="break-words font-medium underline underline-offset-4" href={path + "/" + id}>{name}</Link>
        <p className="text-sm text-stone-600">{reference}{status && " · " + status}</p>
        <p className="text-sm text-stone-600">{formatIndia(date)}</p>
      </li>)}
    </ul>}</CardContent>
  </Card>;
}

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function Dashboard({ searchParams }: { searchParams: Search }) {
  await requireAdminPage();
  const query = await searchParams;
  const from = typeof query.from === "string" ? query.from : undefined;
  const to = typeof query.to === "string" ? query.to : undefined;
  const now = new Date();
  const range = overviewRange(from, to, now);
  const overview = range.startAt && range.endAt && range.from && range.days
    ? await dashboardOverview(await getDatabase(), { ...range, startAt: range.startAt, endAt: range.endAt, from: range.from, days: range.days }, now)
    : null;

  return <div className="space-y-8">
    <div><h1>Overview</h1><p className="admin-intro">Enquiry performance and current studio activity.</p></div>
    <form method="get" className="office-filter">
      <label>From (IST)<input type="date" name="from" defaultValue={range.from ?? from} required /></label>
      <label>To (IST)<input type="date" name="to" defaultValue={range.to ?? to} required /></label>
      <div><button className="office-filter-button" type="submit">Apply dates</button> <Link className="cms-link" href="/admin">Last 30 days</Link></div>
    </form>
    {range.error && <p role="alert">{range.error}</p>}
    {overview && <>
      <section aria-labelledby="period-heading" className="space-y-4">
        <div><h2 id="period-heading">Enquiries in this date range</h2>
          <p className="text-sm text-stone-600">Metrics use current status for active enquiries created in this period.</p></div>
        <MetricGrid items={[
          ["Total enquiries", overview.total], ["New", overview.newCount], ["Qualified", overview.qualified],
          ["Converted", overview.converted], ["Conversion rate", overview.conversionRate.toFixed(1) + "%"],
        ]} />
        <Card className="min-w-0"><CardHeader><h3>Daily enquiry trend</h3></CardHeader>
          <CardContent>{overview.total ? <EnquiryTrend data={overview.trend} /> : <p>No enquiries in this date range.</p>}</CardContent>
        </Card>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Breakdown title="By status" rows={overview.status} total={overview.total} />
          <Breakdown title="By source" rows={overview.source} total={overview.total} />
        </div>
        <Activity title="Recent enquiries" empty="No enquiries in this date range." path="/admin/leads"
          items={overview.recent.map((row) => ({ ...row, id: String(row._id), date: row.createdAt }))} />
      </section>
      <section aria-labelledby="activity-heading" className="space-y-4">
        <div><h2 id="activity-heading">Current studio activity</h2>
          <p className="text-sm text-stone-600">These totals and lists are independent of the selected dates.</p></div>
        <MetricGrid items={[["Pending consultations", overview.pending], ["Upcoming confirmed consultations", overview.upcomingCount], ["Published projects", overview.published]]} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Activity title="Next consultations" empty="No upcoming confirmed consultations." path="/admin/consultations"
            items={overview.schedule.map((row) => ({ ...row, id: String(row._id), date: row.confirmedStartAt }))} />
          <Activity title="Due follow-ups" empty="No open leads with a due follow-up." path="/admin/leads"
            items={overview.followUps.map((row) => ({ ...row, id: String(row._id), date: row.followUpAt }))} />
        </div>
      </section>
    </>}
  </div>;
}
