"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { requestResetInput, resetInput, signInInput } from "./validation";

const titles = { login: "Sign in", forgot: "Request reset link", reset: "Set new password" };
const endpoints = { login: "sign-in/email", forgot: "request-password-reset", reset: "reset-password" };

export function AdminAuthForm({ mode, token, denied }: { mode: keyof typeof titles; token?: string; denied?: boolean }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || success) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = data.get("password");
    const parsed = mode === "login" ? signInInput.safeParse({ email, password })
      : mode === "forgot" ? requestResetInput.safeParse({ email })
      : resetInput.safeParse({ token, newPassword: password });
    if (!parsed.success) {
      setMessage(mode === "reset" ? "Use a valid reset link and a password of at least 12 characters." : "Check the details and try again.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/auth/${endpoints[mode]}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data),
      });
      if (!response.ok) {
        if (response.status === 429) setMessage("Too many attempts. Try again shortly.");
        else if (response.status >= 500) setMessage("The service is temporarily unavailable.");
        else if (mode === "login") setMessage("Sign-in failed. Check your email and password.");
        else if (mode === "reset") setMessage("This reset link may have expired. Request a new link.");
        else setMessage("A reset link could not be requested.");
        return;
      }
      if (mode === "login") {
        // Load the protected page with the new cookie instead of reusing prefetched content.
        window.location.replace("/admin");
        return;
      }
      setSuccess(true);
      setMessage(mode === "forgot" ? "If the account is eligible, you’ll receive a reset link." : "Password updated. You can now sign in.");
    } catch {
      setMessage("The service is temporarily unavailable.");
    } finally {
      setPending(false);
    }
  }

  if (mode === "reset" && !token) return <p><Link className="underline" href="/admin/forgot-password">Request a new reset link</Link></p>;
  return <form method="post" onSubmit={submit} className="grid gap-4">
    {denied && <p role="alert" className="text-sm text-red-800">Administrator access is required.</p>}
    {mode !== "reset" && <label className="grid gap-2 text-sm font-medium">Email
      <input name="email" type="email" autoComplete="email" maxLength={254} required />
    </label>}
    {mode !== "forgot" && <label className="grid gap-2 text-sm font-medium">{mode === "reset" ? "New password" : "Password"}
      <input name="password" type="password" autoComplete={mode === "reset" ? "new-password" : "current-password"}
        minLength={mode === "reset" ? 12 : undefined} maxLength={128} required />
    </label>}
    <Button type="submit" disabled={pending || success}>{pending ? "Please wait…" : titles[mode]}</Button>
    <p role="status" className={success ? "text-sm text-emerald-800" : "text-sm text-red-800"}>{message}</p>
    <Link className="text-sm underline underline-offset-4" href={mode === "login" ? "/admin/forgot-password" : "/admin/login"}>
      {mode === "login" ? "Forgot password?" : "Back to sign in"}
    </Link>
  </form>;
}
