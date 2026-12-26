"use server";

import { requestIdentity } from "../../lib/request-identity";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDatabase } from "../../lib/db";
import { requireAdminWrite } from "../auth/authorization";
import { databaseContentEnabled, siteOrigin } from "../content/public-data";
import { changeConsultation, createConsultationRequest } from "./consultations";
import { changeLead, createEnquiry } from "./leads";
import { OfficeError } from "./input";
import type { SubmissionState } from "./model";
import { scheduleDelivery } from "../email/after-save";

function message(error: unknown) {
  if (error instanceof OfficeError) return error.message;
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const field = issue?.path[0];
    return typeof field === "string" ? `Check the ${field.replace(/[A-Z]/g, (letter) => " " + letter.toLowerCase())} field and try again.`
      : "Check the submitted details and try again.";
  }
  return "Unable to save the request. Please try again.";
}

async function publicRequester() {
  if (!databaseContentEnabled() || process.env.FORMA_ADMIN_MODE === "read-only-demo") {
    throw new OfficeError("Online submissions are unavailable in this preview.");
  }
  const request = await headers();
  const origin = siteOrigin();
  if (origin && request.get("origin") !== origin) throw new OfficeError("Refresh the page before submitting.");
  return requestIdentity(request);
}

export async function submitEnquiry(_previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  try {
    const requester = await publicRequester();
    const db = await getDatabase();
    const reference = await createEnquiry(db, form, { requester });
    scheduleDelivery(db, { type: "leads", reference });
    return { reference };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function requestConsultation(_previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  try {
    const requester = await publicRequester();
    const db = await getDatabase();
    const reference = await createConsultationRequest(db, form, requester);
    scheduleDelivery(db, { type: "consultations", reference });
    return { reference };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function saveLead(id: string | undefined, _previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  try {
    const admin = await requireAdminWrite(await headers());
    const db = await getDatabase();
    if (id) await changeLead(db, id, admin.id, form);
    else await createEnquiry(db, form, { actorUserId: admin.id });
  } catch (error) {
    return { error: message(error) };
  }
  revalidatePath("/admin/leads");
  redirect(id ? `/admin/leads/${id}?saved=1` : "/admin/leads?saved=1");
}

export async function saveConsultation(id: string, _previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  try {
    const admin = await requireAdminWrite(await headers());
    const db = await getDatabase();
    await changeConsultation(db, id, admin.id, form);
    scheduleDelivery(db, { type: "consultations", id });
  } catch (error) {
    return { error: message(error) };
  }
  revalidatePath("/admin/consultations");
  redirect(`/admin/consultations/${id}?saved=1`);
}
