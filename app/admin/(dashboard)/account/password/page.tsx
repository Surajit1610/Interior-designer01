import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { ChangePasswordForm } from "../../../../../features/auth/change-password-form";

export default async function ChangePasswordPage() {
  await requireAdminPage();
  if (readAuthConfig().mode !== "standard") notFound();

  return <>
    <Link className="cms-link" href="/admin">Back to dashboard</Link>
    <h1>Change password</h1>
    <p>Use at least 12 characters. Changing your password signs out your other sessions.</p>
    <ChangePasswordForm />
  </>;
}
