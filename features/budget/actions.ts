"use server";

import { headers } from "next/headers";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDatabase } from "../../lib/db";
import { requireAdminWrite } from "../auth/authorization";
import { enforceRequestLimits } from "../office/idempotency";
import { requestIdentity } from "../../lib/request-identity";
import { databaseContentEnabled, siteOrigin } from "../content/public-data";
import { OfficeError } from "../office/input";
import { saveBudgetPackage } from "./admin-write";
import type { Estimate } from "./model";
import { estimateInput, quoteEstimate } from "./pricing";

type EstimateState = { estimate?: Estimate; submissionKey?: string; error?: string };

export async function calculateEstimate(_previous: EstimateState, form: FormData): Promise<EstimateState> {
  if (!databaseContentEnabled()) return { error: "The estimator is currently unavailable." };
  try {
    const selection = estimateInput(form);
    const request = await headers();
    const origin = siteOrigin();
    if (origin && request.get("origin") !== origin) return { error: "Refresh the page before requesting an estimate." };
    const db = await getDatabase();
    await enforceRequestLimits(db, "estimate", [["requester", requestIdentity(request), 60]]);
    const { estimate } = await quoteEstimate(db, selection);
    return { estimate, submissionKey: randomUUID() };
  } catch (error) {
    if (error instanceof OfficeError) return { error: error.message };
    if (error instanceof z.ZodError) return { error: "Choose a package, property type, scope and valid area." };
    return { error: "The estimate could not be calculated. Try again." };
  }
}

export async function savePackage(id: string | undefined, _previous: { error?: string }, form: FormData) {
  try {
    await requireAdminWrite(await headers());
    await saveBudgetPackage(await getDatabase(), id, form);
  } catch (error) {
    if (error instanceof OfficeError) return { error: error.message };
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return { error: `Check ${issue?.path.join(".") || "the package details"}. ${issue?.message ?? ""}` };
    }
    return { error: "Unable to save pricing. Check your permissions and try again." };
  }
  revalidatePath("/estimate");
  revalidatePath("/admin/budget");
  redirect("/admin/budget?saved=1");
}
