"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";

export function AccountMenu({ name, canChangePassword }: { name: string; canChangePassword: boolean }) {
  const [pending, setPending] = useState(false);
  async function signOut() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw new Error("Sign-out failed.");
      window.location.replace("/admin/login");
    } catch {
      toast.error("Could not sign out. Try again.");
      setPending(false);
    }
  }
  return <details className="admin-account">
    <summary>Account</summary>
    <div><p>{name}</p>{canChangePassword && <Link className="cms-link block" href="/admin/account/password">Change password</Link>}
      <Button disabled={pending} onClick={signOut}>{pending ? "Signing out…" : "Sign out"}</Button></div>
  </details>;
}
