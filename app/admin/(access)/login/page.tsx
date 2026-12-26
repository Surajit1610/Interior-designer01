import { AdminAuthForm } from "../../../../features/auth/forms";

export default async function Login({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  return <><h1>Admin sign in</h1><AdminAuthForm mode="login" denied={denied === "1"} /></>;
}
