import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdminPage } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { LeadFields, OfficeActionForm } from "../../../../../features/office/forms";
import { saveLead } from "../../../../../features/office/actions";
import { OfficePagination } from "../../../../../features/office/admin-view";
import { recordId } from "../../../../../features/office/input";
import { leadStatuses } from "../../../../../features/office/model";
import { historyForLead, historyPage, pageSize, serviceChoices } from "../../../../../features/office/read";
import { formatIndia, indiaInput } from "../../../../../features/office/time";
import { collection, getDatabase } from "../../../../../lib/db";
import { formatRupees } from "../../../../../features/budget/model";

export default async function LeadDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; page?: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const { saved, page: pageInput } = await searchParams;
  const db = await getDatabase();
  const readonly = readAuthConfig().mode !== "standard";
  if (id === "new") {
    if (readonly) notFound();
    return <><Link className="cms-link" href="/admin/leads">Back to leads</Link><h1>New lead</h1>
      <OfficeActionForm action={saveLead.bind(null, undefined)} label="Create lead">
        <div className="cms-fields"><LeadFields services={await serviceChoices(db)} consent="manual" /></div>
      </OfficeActionForm>
    </>;
  }
  const parsed = recordId.safeParse(id);
  if (!parsed.success) notFound();
  const _id = new ObjectId(parsed.data);
  const lead = await collection(db, "leads").findOne({ _id });
  if (!lead) notFound();
  const page = historyPage(pageInput);
  const [events, services, linked] = await Promise.all([
    historyForLead(db, _id, page),
    collection(db, "services").find({ $or: [{ active: true }, { _id: { $in: lead.services.map((item) => item.serviceId) } }] },
      { projection: { _id: 1, slug: 1, name: 1 } }).sort({ displayOrder: 1 }).limit(80).toArray(),
    collection(db, "consultations").find({ leadId: _id }, { projection: { reference: 1, status: 1, confirmedStartAt: 1, requestedStartAt: 1 } })
      .sort({ createdAt: -1 }).limit(15).toArray(),
  ]);
  const mutable = !readonly && !lead.archivedAt;
  const action = saveLead.bind(null, id);
  const selectedIds = new Set(lead.services.map((item) => String(item.serviceId)));
  const selectedServices = services.filter((item) => selectedIds.has(String(item._id))).map((item) => item.slug);
  return <>
    <Link className="cms-link" href="/admin/leads">Back to leads</Link>
    <div className="cms-heading"><h1>{lead.name}</h1><span>{lead.reference} · {lead.status}{lead.archivedAt && " · Archived"}</span></div>
    {saved === "1" && <p role="status" className="cms-success">Lead updated.</p>}
    <div className="office-summary">
      <p><a href={`tel:${lead.phone}`}>{lead.phone}</a>{lead.email && <> · <a href={`mailto:${lead.email}`}>{lead.email}</a></>}
        {lead.contactConsent && <> · <a href={`https://wa.me/${lead.phone.slice(1)}`}>WhatsApp</a></>}</p>
      <p>{lead.propertyType} · {lead.location} · {lead.areaSqFt.toLocaleString("en-IN")} sq ft</p>
      <p>Source {lead.source}{lead.attribution?.campaign && ` · Campaign ${lead.attribution.campaign}`} · Follow-up {formatIndia(lead.followUpAt)}</p>
      {lead.requirements && <p>{lead.requirements}</p>}
      {lead.estimateSnapshot && <p>
        Saved estimate · {lead.estimateSnapshot.packageName} · {lead.estimateSnapshot.scope.label} · {lead.estimateSnapshot.areaSqFt.toLocaleString("en-IN")} sq ft · {formatRupees(lead.estimateSnapshot.low)}–{formatRupees(lead.estimateSnapshot.high)}
        {lead.estimateSnapshot.isDemo && " · Demo pricing"}
      </p>}
    </div>
    {mutable && <div className="office-operations">
      <section><h2>Status</h2><OfficeActionForm action={action} label="Update status">
        <input type="hidden" name="intent" value="status" />
        <label>Status<select name="status" defaultValue={lead.status}>{leadStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      </OfficeActionForm></section>
      <section><h2>Follow-up</h2><OfficeActionForm action={action} label="Save follow-up">
        <input type="hidden" name="intent" value="follow-up" />
        <label>Follow-up date and time (IST)<input type="datetime-local" name="followUpAt" defaultValue={indiaInput(lead.followUpAt)} /></label>
        <p>Leave blank to clear the follow-up.</p>
      </OfficeActionForm></section>
      <section><h2>Internal note</h2><OfficeActionForm action={action} label="Add note">
        <input type="hidden" name="intent" value="note" /><label>Note<textarea name="note" maxLength={4000} rows={3} required /></label>
      </OfficeActionForm></section>
    </div>}
    <section className="office-history"><h2>Activity</h2>
      {!events.length ? <p>No activity recorded.</p> : <ul className="cms-list">{events.slice(0, pageSize).map((event) => <li key={String(event._id)}>
        <div><strong>{event.kind.replaceAll("_", " ")}</strong>
          {event.fromStatus && <p>{event.fromStatus} → {event.toStatus}</p>}
          {event.kind === "follow_up" && <p>{formatIndia(event.previousFollowUpAt)} → {formatIndia(event.nextFollowUpAt)}</p>}
          {event.note && <p>{event.note}</p>}
        </div><time dateTime={event.createdAt.toISOString()}>{formatIndia(event.createdAt)}</time>
      </li>)}</ul>}
      <OfficePagination path={`/admin/leads/${id}`} page={page} count={events.length} />
    </section>
    {linked.length > 0 && <section className="office-history"><h2>Linked consultations</h2><ul className="cms-list">{linked.map((item) => <li key={String(item._id)}>
      <Link href={`/admin/consultations/${item._id}`}>{item.reference}</Link><span>{item.status} · {formatIndia(item.confirmedStartAt ?? item.requestedStartAt)}</span>
    </li>)}</ul></section>}
    {mutable && <>
      <details className="office-history"><summary>Edit lead details</summary>
        <OfficeActionForm action={action} label="Save lead details">
          <input type="hidden" name="intent" value="edit" /><input type="hidden" name="revision" value={lead.updatedAt.toISOString()} />
          <div className="cms-fields">
            <LeadFields values={{ ...lead, selectedServices }} services={services.map(({ slug, name }) => ({ key: slug, label: name }))}
              consent={lead.source === "manual" ? "manual" : "hide"} />
          </div>
        </OfficeActionForm>
      </details>
      <OfficeActionForm action={action} label="Archive lead" confirm="Archive this lead? It will move out of the active leads list.">
        <input type="hidden" name="intent" value="archive" />
      </OfficeActionForm>
    </>}
  </>;
}
