import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdminPage } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { saveConsultation } from "../../../../../features/office/actions";
import { OfficePagination } from "../../../../../features/office/admin-view";
import { OfficeActionForm } from "../../../../../features/office/forms";
import { recordId } from "../../../../../features/office/input";
import { historyForConsultation, historyPage, pageSize } from "../../../../../features/office/read";
import { formatIndia, indiaInput } from "../../../../../features/office/time";
import { collection, getDatabase } from "../../../../../lib/db";

export default async function ConsultationDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ page?: string; saved?: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const parsed = recordId.safeParse(id);
  if (!parsed.success) notFound();
  const { page: pageInput, saved } = await searchParams;
  const db = await getDatabase();
  const _id = new ObjectId(parsed.data);
  const appointment = await collection(db, "consultations").findOne({ _id });
  if (!appointment) notFound();
  const page = historyPage(pageInput);
  const [events, lead] = await Promise.all([
    historyForConsultation(db, _id, page),
    appointment.leadId ? collection(db, "leads").findOne({ _id: appointment.leadId }, { projection: { name: 1, reference: 1 } }) : null,
  ]);
  const action = saveConsultation.bind(null, id);
  const mutable = readAuthConfig().mode === "standard";
  const pending = appointment.status === "Pending";
  const scheduled = appointment.status === "Confirmed" || appointment.status === "Rescheduled";
  return <>
    <Link className="cms-link" href="/admin/consultations">Back to consultations</Link>
    <div className="cms-heading"><h1>{appointment.name}</h1><span>{appointment.reference} · {appointment.status}</span></div>
    {saved === "1" && <p role="status" className="cms-success">Consultation updated.</p>}
    <div className="office-summary">
      <p>{appointment.typeLabel} · {appointment.location}</p>
      <p><a href={`tel:${appointment.phone}`}>{appointment.phone}</a>{appointment.email && <> · <a href={`mailto:${appointment.email}`}>{appointment.email}</a></>}</p>
      <p>Requested {formatIndia(appointment.requestedStartAt)}</p>
      {appointment.confirmedStartAt && <p>Scheduled {formatIndia(appointment.confirmedStartAt)} to {formatIndia(appointment.confirmedEndAt)}</p>}
      <p>{appointment.requirements}</p>
      <p>Related lead {lead ? <Link href={`/admin/leads/${lead._id}`}>{lead.name} ({lead.reference})</Link> : "—"}</p>
    </div>
    {mutable && <div className="office-operations">
      {(pending || scheduled) && <section><h2>Schedule</h2>
        <OfficeActionForm action={action} label={pending ? "Confirm consultation" : "Reschedule consultation"}>
          <input type="hidden" name="intent" value={pending ? "confirm" : "reschedule"} /><input type="hidden" name="version" value={appointment.version} />
          <label>Start date and time (IST)<input type="datetime-local" name="startAt" step={900} required
            defaultValue={indiaInput(appointment.confirmedStartAt ?? appointment.requestedStartAt)} /></label>
        </OfficeActionForm>
        {scheduled && <OfficeActionForm action={action} label="Mark completed">
          <input type="hidden" name="intent" value="complete" /><input type="hidden" name="version" value={appointment.version} />
        </OfficeActionForm>}
        <OfficeActionForm action={action} label="Cancel consultation" confirm="Cancel this consultation and release its reserved time?">
          <input type="hidden" name="intent" value="cancel" /><input type="hidden" name="version" value={appointment.version} />
        </OfficeActionForm>
      </section>}
      <section><h2>Related lead</h2><OfficeActionForm action={action} label="Save lead link">
        <input type="hidden" name="intent" value="link" /><label>Lead reference<input name="leadReference" defaultValue={lead?.reference} maxLength={48} /></label>
        <p>Leave blank to remove the link.</p>
      </OfficeActionForm></section>
      <section><h2>Internal note</h2><OfficeActionForm action={action} label="Add note">
        <input type="hidden" name="intent" value="note" /><label>Note<textarea name="note" rows={3} maxLength={4000} required /></label>
      </OfficeActionForm></section>
    </div>}
    <section className="office-history"><h2>Activity</h2>
      {!events.length ? <p>No activity recorded.</p> : <ul className="cms-list">{events.slice(0, pageSize).map((event) => <li key={String(event._id)}>
        <div><strong>{event.kind}</strong>{event.note && <p>{event.note}</p>}
          {event.after && <p>{event.after.status}{event.after.startAt && ` · ${formatIndia(event.after.startAt)}`}</p>}</div>
        <time dateTime={event.createdAt.toISOString()}>{formatIndia(event.createdAt)}</time>
      </li>)}</ul>}
      <OfficePagination path={`/admin/consultations/${id}`} page={page} count={events.length} />
    </section>
  </>;
}
