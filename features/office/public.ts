import "server-only";
import { getDatabase } from "../../lib/db";
import { databaseContentEnabled } from "../content/public-data";
import { consultationTypes, serviceChoices } from "./read";

export function publicOfficeEnabled() {
  return databaseContentEnabled() && process.env.FORMA_ADMIN_MODE !== "read-only-demo";
}

export async function enquiryChoices() {
  return publicOfficeEnabled() ? serviceChoices(await getDatabase()) : [];
}
export async function publicConsultationChoices() {
  if (!publicOfficeEnabled()) return [];
  return (await consultationTypes(await getDatabase())).filter(({ active }) => active).map(({ key, label }) => ({ key, label }));
}
