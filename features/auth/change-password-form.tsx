"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { changePasswordInput } from "./validation";

export function ChangePasswordForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSaved(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = data.get("currentPassword");
    const newPassword = data.get("newPassword");
    if (newPassword !== data.get("confirmPassword")) {
      setError("The new passwords do not match.");
      return;
    }
    const input = changePasswordInput.safeParse({ currentPassword, newPassword });
    if (!input.success) {
      setError("Enter your current password and choose a different password with 12–128 characters.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      if (!response.ok) {
        if (response.status === 401) setError("Your session expired. Sign in again.");
        else if (response.status === 403) setError("Password changes are unavailable for this account.");
        else if (response.status === 429) setError("Too many attempts. Try again in a minute.");
        else if (response.status === 400) setError("Check your current password and try again.");
        else setError("Could not change your password. Try again.");
        return;
      }
      form.reset();
      setSaved(true);
    } catch {
      setError("Could not change your password. Try again.");
    } finally {
      setPending(false);
    }
  }

  return <form method="post" className="office-admin-form max-w-md" onSubmit={submit}>
    <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>
    <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
    <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
    <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save new password"}</Button>
    {error && <p className="cms-error" role="alert">{error}</p>}
    {saved && <p className="cms-success" role="status">Password updated. Your other sessions were signed out.</p>}
  </form>;
}
