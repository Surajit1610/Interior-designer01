"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";

export function Inquiry() {
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    setStatus("Your details passed validation. This demo does not send or save inquiries.");
  }

  return <form className="inquiry-form" onSubmit={validate} onChange={() => setStatus("")} aria-describedby="form-note">
    <label>Name<input autoComplete="name" name="name" placeholder="Your name" required /></label>
    <label>Email<input autoComplete="email" type="email" name="email" placeholder="you@example.com" required /></label>
    <label>Phone <span>(optional)</span><input autoComplete="tel" type="tel" name="phone" placeholder="Phone number" /></label>
    <label>Project type<select name="type" defaultValue="" required><option value="" disabled>Select a project type</option><option>Residential</option><option>Commercial</option><option>Renovation</option><option>Consultation</option><option>Other</option></select></label>
    <label>Project location<input name="location" placeholder="City or region" required /></label>
    <label>Approximate budget (INR)
      <select name="budget" defaultValue="" required>
        <option value="" disabled>Select a budget range</option>
        <option>Under ₹46 lakh</option>
        <option>₹46 lakh to under ₹1.39 crore</option>
        <option>₹1.39 crore to under ₹2.78 crore</option>
        <option>₹2.78 crore and above</option>
        <option>To be discussed</option>
      </select>
    </label>
    <label className="form-wide">Tell us about the project<textarea name="description" placeholder="What are you hoping to change or create?" rows={3} required /></label>
    <div className="form-wide form-actions"><button className="button button-light" type="submit" disabled={!ready}>Review inquiry <ArrowUpRight size={17} /></button><p id="form-note">Demo form. Inquiries are neither sent nor stored.</p></div>
    <p role="status" className="form-wide form-status">{status}</p>
  </form>;
}

