"use client";

import { startTransition, useActionState, useState } from "react";
import { whatsappLink } from "../content/whatsapp";
import { PublicOfficeForm } from "../office/forms";
import { propertyTypes, type Choice } from "../office/model";
import { calculateEstimate } from "./actions";
import { estimateDisclaimer, formatRupees, type PackageOption } from "./model";

export function BudgetEstimator({ packages, services, canEnquire, whatsappNumber }: {
  packages: PackageOption[]; services: Choice[]; canEnquire: boolean; whatsappNumber?: string;
}) {
  const [state, action, pending] = useActionState(calculateEstimate, {});
  const [selected, setSelected] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [area, setArea] = useState("");
  const [scope, setScope] = useState("");
  const pack = packages.find((option) => option.slug === selected);
  const quote = state.estimate;
  const currentQuote = quote && quote.packageSlug === selected && quote.propertyType === propertyType
    && quote.areaSqFt === Number(area) && quote.scopeKey === scope ? quote : undefined;
  const availablePackages = packages.filter((option) => !propertyType || !option.propertyTypes?.length || option.propertyTypes.includes(propertyType));

  const whatsapp = currentQuote && whatsappLink(whatsappNumber, "the " + currentQuote.packageName + " design estimate");

  if (!packages.length) return <p>No budget packages are available right now.</p>;
  return <div className="budget-flow">
    <form className="inquiry-form" action={action} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <label>Property type<select name="propertyType" value={propertyType} required onChange={(event) => {
        setPropertyType(event.target.value); setSelected(""); setScope("");
      }}><option value="" disabled>Choose a property type</option>{propertyTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Property area (sq ft)<input type="number" name="areaSqFt" min={1} max={1000000} required value={area}
        onChange={(event) => setArea(event.target.value)} /></label>
      <label>Design package<select name="packageSlug" value={selected} required onChange={(event) => { setSelected(event.target.value); setScope(""); }}>
        <option value="" disabled>Choose a package</option>
        {availablePackages.map((item) => <option key={item.slug} value={item.slug}>{item.name}{item.isDemo ? " (demo pricing)" : ""}</option>)}
      </select></label>
      <label>Design scope<select name="scopeKey" value={scope} required onChange={(event) => setScope(event.target.value)}>
        <option value="" disabled>Choose a scope</option>
        {pack?.scopeOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {pack && <div className="form-wide"><p>{pack.description}</p>{pack.inclusions.length > 0 && <ul className="budget-inclusions">{pack.inclusions.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>}</div>}
      <button className="button button-light" type="submit" disabled={pending}>{pending ? "Calculating…" : "Calculate estimate"}</button>
      {state.error && <p role="alert" className="form-wide">{state.error}</p>}
    </form>
    {currentQuote && <section className="budget-result" aria-label="Budget estimate">
      <div role="status">
        <p className="eyebrow">{currentQuote.packageName} · {currentQuote.scopeLabel}</p>
        <p className="budget-amount">{formatRupees(currentQuote.low)} – {formatRupees(currentQuote.high)}</p>
        {currentQuote.isDemo && <p>Fictional demo pricing</p>}
        <p>{estimateDisclaimer}</p>
      </div>
      {whatsapp && <p><a className="text-link" href={whatsapp}>Discuss this estimate on WhatsApp</a></p>}
      {canEnquire && state.submissionKey && <details key={state.submissionKey}>
        <summary>Send an enquiry with this estimate</summary>
        <PublicOfficeForm mode="enquiry" choices={services} submissionKey={state.submissionKey} enabled estimate={currentQuote} />
      </details>}
    </section>}
  </div>;
}
