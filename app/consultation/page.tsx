import { randomUUID } from "node:crypto";
import Link from "next/link";
import { connection } from "next/server";
import { PublicOfficeForm } from "../../features/office/forms";
import { publicConsultationChoices, publicOfficeEnabled } from "../../features/office/public";

export const metadata = { title: "Request a consultation | FORMA Studio" };
export default async function ConsultationPage() {
  await connection();
  return <main className="contact band">
    <div className="wrap contact-grid">
      <div><p className="eyebrow">FORMA Studio</p><h1>Request a consultation</h1>
        <p>Choose a preferred date and time. The studio will confirm availability.</p>
        <Link className="text-link" href="/">Back to FORMA Studio</Link>
      </div>
      <PublicOfficeForm mode="consultation" choices={await publicConsultationChoices()} enabled={publicOfficeEnabled()} submissionKey={randomUUID()} />
    </div>
  </main>;
}
