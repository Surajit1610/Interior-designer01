"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "../../components/ui/button";
import { attributionKeys, budgetBands, propertyTypes, type Choice, type SubmissionState } from "./model";
import { requestConsultation, submitEnquiry } from "./actions";
import type { Estimate } from "../budget/model";

export type FormAction = (previous: SubmissionState, form: FormData) => Promise<SubmissionState>;
export type LeadFieldsValue = {
  name?: string; phone?: string; email?: string; location?: string; propertyType?: string; areaSqFt?: number;
  budgetBand?: string; timeline?: string; requirements?: string; selectedServices?: string[]; contactConsent?: boolean;
};

function ContactFields({ values = {} }: { values?: LeadFieldsValue }) {
  return <>
    <label>Name<input autoComplete="name" name="name" placeholder="Your name" defaultValue={values.name} maxLength={120} required /></label>
    <label>Phone<input autoComplete="tel" type="tel" name="phone" placeholder="+91" defaultValue={values.phone} maxLength={30} required /></label>
    <label>Email (optional)<input autoComplete="email" type="email" name="email" placeholder="you@example.com" defaultValue={values.email} maxLength={254} /></label>
    <label>Property location<input name="location" placeholder="City or region" defaultValue={values.location} maxLength={160} required /></label>
  </>;
}

export function LeadFields({ values = {}, services, consent = "public" }: {
  values?: LeadFieldsValue; services: Choice[]; consent?: "public" | "manual" | "hide";
}) {
  return <>
    <ContactFields values={values} />
    <label>Property type<select name="propertyType" defaultValue={values.propertyType ?? ""} required>
      <option value="" disabled>Choose a property type</option>
      {propertyTypes.map((item) => <option key={item}>{item}</option>)}
    </select></label>
    <label>Property area (sq ft)<input name="areaSqFt" type="number" min={1} max={1000000} defaultValue={values.areaSqFt} required /></label>
    <label>Approximate budget (INR)<select name="budgetBand" defaultValue={values.budgetBand ?? ""} required>
      <option value="" disabled>Select a budget range</option>
      {budgetBands.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>Expected timeline<input name="timeline" maxLength={120} placeholder="e.g. Within 3 months" defaultValue={values.timeline} required /></label>
    {services.length > 0 && <fieldset className="form-wide office-service-options">
      <legend>Required services</legend>
      {services.map(({ key, label }) => <label key={key} className="office-check">
        <input type="checkbox" name="serviceSlugs" value={key} defaultChecked={values.selectedServices?.includes(key)} />{label}
      </label>)}
    </fieldset>}
    <label className="form-wide cms-wide">Tell us about the project<textarea name="requirements" maxLength={4000} rows={3}
      placeholder="What are you hoping to change or create?" defaultValue={values.requirements} /></label>
    {consent !== "hide" && <label className="form-wide cms-wide office-check">
      <input type="checkbox" name="contactConsent" required={consent === "public"} defaultChecked={values.contactConsent} />
      {consent === "public" ? "I agree to be contacted about this enquiry." : "The customer has agreed to be contacted."}
    </label>}
  </>;
}

function submitPreservingFields(event: FormEvent<HTMLFormElement>, action: (data: FormData) => void, track: boolean) {
  event.preventDefault();
  const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
  if (track) {
    const query = new URLSearchParams(window.location.search);
    for (const key of attributionKeys) {
      const value = query.get("utm_" + key);
      if (value) form.set("utm_" + key, value.slice(0, 120));
    }
  }
  startTransition(() => action(form));
}

export function PublicOfficeForm({ mode, choices, submissionKey, enabled, estimate }: {
  mode: "enquiry" | "consultation"; choices: Choice[]; submissionKey: string; enabled: boolean; estimate?: Estimate;
}) {
  const enquiry = mode === "enquiry";
  const [state, action, pending] = useActionState(enquiry ? submitEnquiry : requestConsultation, {});
  if (state.reference) return <div className="office-confirmation" role="status">
    <p>{enquiry ? "Your enquiry was received." : "Your requested time is awaiting studio confirmation."}</p>
    <p>Reference <strong>{state.reference}</strong></p>
  </div>;
  const available = enabled && (enquiry || choices.length > 0);

  return <form className="inquiry-form" action={action} aria-describedby="form-note"
    onSubmit={(event) => { if (!available || pending) event.preventDefault(); else submitPreservingFields(event, action, enquiry); }}>
    <input type="hidden" name="submissionKey" value={submissionKey} />
    {estimate && <>
      <input type="hidden" name="estimatePackage" value={estimate.packageSlug} />
      <input type="hidden" name="estimateScope" value={estimate.scopeKey} />
      <input type="hidden" name="estimateVersion" value={estimate.version} />
      <input type="hidden" name="estimateArea" value={estimate.areaSqFt} />
      <input type="hidden" name="estimateProperty" value={estimate.propertyType} />
    </>}
    {enquiry ? <LeadFields services={choices} values={estimate} /> : <>
      <ContactFields />
      <label>Consultation type<select name="typeKey" defaultValue="" required>
        <option value="" disabled>Choose a consultation type</option>
        {choices.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Preferred date<input name="date" type="date" required /></label>
      <label>Preferred time (IST)<input name="time" type="time" step={900} required /></label>
      <label className="form-wide">Project requirements<textarea name="requirements" maxLength={4000} rows={3} required /></label>
    </>}
    <div className="form-wide form-actions">
      <button className="button button-light" type="submit" disabled={!available || pending}>
        {pending ? "Submitting…" : enquiry ? "Send enquiry" : "Request consultation"} <ArrowUpRight size={17} />
      </button>
      <p id="form-note">{!available ? "Online submissions are currently unavailable."
        : enquiry ? "We’ll use your details to respond to your enquiry."
        : "Requested times are subject to studio confirmation."}</p>
    </div>
    {state.error && <p role="alert" className="form-wide form-status">{state.error}</p>}
  </form>;
}

export function OfficeActionForm({ action: serverAction, children, label, confirm }: {
  action: FormAction; children: ReactNode; label: string; confirm?: string;
}) {
  const [result, action, pending] = useActionState(serverAction, {});
  return <form className="office-admin-form" action={action} onSubmit={(event) => {
    if (pending || (confirm && !window.confirm(confirm))) event.preventDefault();
    else submitPreservingFields(event, action, false);
  }}>
    {children}
    <Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button>
    {result.error && <p role="alert" className="cms-error">{result.error}</p>}
  </form>;
}
