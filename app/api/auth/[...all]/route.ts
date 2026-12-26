import { toNextJsHandler } from "better-auth/next-js";
import { isIP } from "node:net";
import { z } from "zod";
import { readAuthConfig } from "../../../../features/auth/config";
import { getAuth } from "../../../../features/auth/server";
import { changePasswordInput, requestResetInput, resetInput, signInInput } from "../../../../features/auth/validation";
import { AdminAccessError, requireAdminWrite } from "../../../../features/auth/authorization";

export const runtime = "nodejs";
const inputs = {
  "sign-in/email": signInInput,
  "sign-out": z.strictObject({}),
  "request-password-reset": requestResetInput,
  "reset-password": resetInput,
  "change-password": changePasswordInput,
};
function errorResponse(status: number) {
  return Response.json({ message: "Unable to complete the authentication request." }, {
    status, headers: { "Cache-Control": "no-store" },
  });
}
function noStore(response: Response) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}
async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "{}";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/auth/get-session" || url.search) return errorResponse(404);
  try {
    return noStore(await toNextJsHandler(await getAuth()).GET(request));
  } catch {
    return errorResponse(503);
  }
}
export async function POST(request: Request) {
  const url = new URL(request.url);
  const endpoint = url.pathname.slice("/api/auth/".length);
  if (url.search || !Object.hasOwn(inputs, endpoint)) return errorResponse(404);
  try {
    const config = readAuthConfig();
    if (request.headers.get("origin") !== config.origin) return errorResponse(403);
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return errorResponse(415);
    if (config.mode === "read-only-demo" && (endpoint === "request-password-reset" || endpoint === "reset-password")) {
      return errorResponse(403);
    }
    let body: unknown;
    try {
      const text = await readBody(request);
      if (text === null) return errorResponse(413);
      body = JSON.parse(text);
    } catch {
      return errorResponse(400);
    }
    const input = inputs[endpoint as keyof typeof inputs].safeParse(body);
    if (!input.success) return errorResponse(400);
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    const clientIp = config.trustedIpHeader ? request.headers.get(config.trustedIpHeader) : null;
    headers.set("x-forma-auth-ip", clientIp && isIP(clientIp) ? clientIp : "127.0.0.1");
    if (endpoint === "change-password") await requireAdminWrite(headers);
    const payload = endpoint === "change-password" ? { ...input.data, revokeOtherSessions: true } : input.data;
    const validated = new Request(request.url, { method: "POST", headers, body: JSON.stringify(payload) });
    return noStore(await toNextJsHandler(await getAuth()).POST(validated));
  } catch (error) {
    if (error instanceof AdminAccessError) return errorResponse(error.status);
    return errorResponse(503);
  }
}
