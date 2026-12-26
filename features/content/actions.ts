"use server";

import { headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminWrite } from "../auth/authorization";
import { getDatabase } from "../../lib/db";
import { contentTag, isContentSection } from "./model";
import { ContentError, deleteCategory, writeContent } from "./write";

type State = { error?: string };

export async function saveContent(section: string, id: string | undefined, _state: State, form: FormData): Promise<State> {
  try {
    await requireAdminWrite(await headers());
    if (!isContentSection(section)) return { error: "Unknown content section." };
    const db = await getDatabase();
    if (section === "categories" && id && form.get("intent") === "delete") await deleteCategory(db, id);
    else await writeContent(db, section, id, form);
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues.map((issue) => `${issue.path.join(".") || "Content"}: ${issue.message}`).join(" ") };
    if (error instanceof ContentError) return { error: error.message };
    return { error: "Unable to save this change. Check your permissions and try again." };
  }
  updateTag(contentTag);
  revalidatePath("/");
  revalidatePath("/admin/" + section);
  redirect("/admin/" + section + "?saved=1");
}
