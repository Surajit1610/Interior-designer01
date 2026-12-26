import Link from "next/link";
import { connection } from "next/server";
import { BudgetEstimator } from "../../features/budget/estimator";
import { listEstimatePackages } from "../../features/budget/pricing";
import { databaseContentEnabled, getPublicWhatsApp } from "../../features/content/public-data";
import { enquiryChoices, publicOfficeEnabled } from "../../features/office/public";
import { getDatabase } from "../../lib/db";

export const metadata = { title: "Budget estimator | FORMA Studio" };

export default async function EstimatePage() {
  await connection();
  const [packages, services, whatsappNumber] = await Promise.all([
    databaseContentEnabled() ? getDatabase().then(listEstimatePackages) : [],
    enquiryChoices(),
    getPublicWhatsApp(),
  ]);
  return <main className="contact band">
    <div className="wrap contact-grid">
      <div><p className="eyebrow">FORMA Studio</p><h1>Budget estimator</h1>
        <p>Choose a design package and enter your property area to see an approximate range in INR.</p>
        <Link className="text-link" href="/">Back to FORMA Studio</Link>
      </div>
      <BudgetEstimator whatsappNumber={whatsappNumber} packages={packages} services={services} canEnquire={publicOfficeEnabled()} />
    </div>
  </main>;
}
