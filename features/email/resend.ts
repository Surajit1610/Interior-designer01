import "server-only";
import { Resend } from "resend";
import type { SendMail } from "./delivery";

export function resendTransport(): SendMail | undefined {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from || process.env.FORMA_ADMIN_MODE === "read-only-demo") return undefined;
  const client = new Resend(apiKey);
  return async ({ idempotencyKey, ...message }) => {
    const result = await client.emails.send({ ...message, from }, {
      idempotencyKey, signal: AbortSignal.timeout(6000),
    });
    if (result.error || !result.data?.id) throw new Error("Email provider did not confirm delivery.");
    return result.data.id;
  };
}
