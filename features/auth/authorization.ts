import "server-only";

import { getSessionCookie } from "better-auth/cookies";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAuth } from "./server";
import { readAuthConfig } from "./config";

export class AdminAccessError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "Authentication required." : "Administrator access required.");
  }
}

export async function requireAdmin(requestHeaders: Headers) {
  if (!getSessionCookie(requestHeaders)) throw new AdminAccessError(401);
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new AdminAccessError(401);
  if (session.user.role !== "admin" || session.user.banned) throw new AdminAccessError(403);
  return { id: session.user.id, name: session.user.name, email: session.user.email };
}

export async function requireAdminPage() {
  try {
    return await requireAdmin(await headers());
  } catch (error) {
    if (error instanceof AdminAccessError) {
      redirect(error.status === 403 ? "/admin/login?denied=1" : "/admin/login");
    }
    throw error;
  }
}

export async function requireAdminWrite(requestHeaders: Headers) {
  const user = await requireAdmin(requestHeaders);
  if (readAuthConfig().mode !== "standard") throw new AdminAccessError(403);
  return user;
}
