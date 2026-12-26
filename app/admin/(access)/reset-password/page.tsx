import { AdminAuthForm } from "../../../../features/auth/forms";

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <><h1>Choose a new password</h1><AdminAuthForm mode="reset" token={typeof token === "string" ? token : undefined} /></>;
}
