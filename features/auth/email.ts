import "server-only";

import { createHash } from "node:crypto";
import { resendTransport } from "../email/resend";

export function createResetDelivery(origin: string) {
  return async (email: string, token: string) => {
    const url = new URL("/admin/reset-password", origin);
    url.searchParams.set("token", token);
    try {
      const send = resendTransport();
      if (!send) {
        console.error("Admin password reset email is not configured.");
        return;
      }
      await send({
        to: email,
        subject: "Reset your FORMA admin password",
        text: `Reset your FORMA admin password within 30 minutes: ${url.href}\n\nIf you did not request a reset, you can ignore this message.`,
        idempotencyKey: "admin-reset:" + createHash("sha256").update(token).digest("hex"),
      });
    } catch {
      console.error("Admin password reset email delivery failed.");
    }
  };
}
