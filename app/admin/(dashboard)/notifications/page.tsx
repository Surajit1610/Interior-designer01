import { requireAdminPage } from "../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../features/auth/config";
import { retryEmails } from "../../../../features/email/actions";
import { maxEmailAttempts } from "../../../../features/email/delivery";
import { resendTransport } from "../../../../features/email/resend";
import { OfficeActionForm } from "../../../../features/office/forms";
import { formatIndia } from "../../../../features/office/time";
import { collection, getDatabase } from "../../../../lib/db";

export default async function Notifications({ searchParams }: { searchParams: Promise<{ sent?: string; failed?: string; skipped?: string }> }) {
  await requireAdminPage();
  const [query, db] = await Promise.all([searchParams, getDatabase()]);
  const outbox = collection(db, "notificationOutbox");
  const projection = { state: 1, attempts: 1, nextAttemptAt: 1, lastError: 1, payload: 1, template: 1, claimedUntil: 1, firstAttemptAt: 1 };
  const [pending, recent] = await Promise.all([
    outbox.find({ state: { $in: ["pending", "failed", "sending"] } }, { projection }).sort({ nextAttemptAt: 1 }).limit(50).toArray(),
    outbox.find({ state: "sent" }, { projection }).sort({ updatedAt: -1 }).limit(10).toArray(),
  ]);
  const readonly = readAuthConfig().mode !== "standard";
  const configured = Boolean(resendTransport());
  const now = new Date().getTime();
  const count = (value?: string) => /^\d{1,2}$/.test(value ?? "") ? Number(value) : 0;
  return <><h1>Email delivery</h1>
    {!configured && <p>Configure Resend and a verified sender to deliver queued email.</p>}
    {query.sent !== undefined && <p role="status">{count(query.sent)} sent, {count(query.failed)} failed, {count(query.skipped)} superseded.</p>}
    {!readonly && configured && <OfficeActionForm action={retryEmails} label="Send due emails"><p>Processes up to 25 due notices.</p></OfficeActionForm>}
    <h2>Delivery queue</h2>
    {!pending.length ? <p>No email is waiting for delivery.</p> : <ul className="cms-list">{pending.map((item) => {
      const expired = item.firstAttemptAt && item.firstAttemptAt.getTime() <= now - 23 * 3600_000;
      const id = String(item._id);
      const due = !expired && item.attempts < maxEmailAttempts && (item.state === "sending"
        ? !!item.claimedUntil && item.claimedUntil.getTime() <= now
        : item.nextAttemptAt.getTime() <= now);
      return <li key={id}>
        <div><strong>{item.payload.reference}</strong> · {item.template.replaceAll("_", " ")}
          <p>{expired ? "Retry window ended" : item.state} · {item.attempts} attempts{!expired && item.state === "failed" && item.attempts < maxEmailAttempts ? ` · Retry after ${formatIndia(item.nextAttemptAt)}` : ""}</p>
          {item.lastError && <p>{item.lastError}</p>}
        </div>
        {!readonly && configured && due && <OfficeActionForm action={retryEmails} label="Retry email"><input type="hidden" name="noticeId" value={id} /></OfficeActionForm>}
      </li>;
    })}</ul>}
    <h2>Recently sent</h2>
    {!recent.length ? <p>No emails have been sent.</p> : <ul className="cms-list">{recent.map((item) => <li key={String(item._id)}>
      <span>{item.payload.reference}</span><span>{item.template.replaceAll("_", " ")}</span>
    </li>)}</ul>}
  </>;
}
