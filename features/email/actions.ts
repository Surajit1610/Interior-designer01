"use server";

import { ObjectId } from "mongodb";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDatabase } from "../../lib/db";
import { requireAdminWrite } from "../auth/authorization";
import { field, recordId } from "../office/input";
import { deliverPending } from "./delivery";
import { resendTransport } from "./resend";

export async function retryEmails(_previous: { error?: string }, form: FormData) {
  let result;
  try {
    await requireAdminWrite(await headers());
    const value = field(form, "noticeId");
    const noticeId = value ? new ObjectId(recordId.parse(value)) : undefined;
    const send = resendTransport();
    if (!send) return { error: "Configure the Resend API key and verified sender before attempting delivery." };
    result = await deliverPending(await getDatabase(), send, { noticeId, limit: noticeId ? 1 : 25 });
  } catch {
    return { error: "Email processing could not complete. Saved requests are available in the dashboard." };
  }
  revalidatePath("/admin/notifications");
  redirect(`/admin/notifications?sent=${result.sent}&failed=${result.failed}&skipped=${result.skipped}`);
}
