import { MongoServerError, ObjectId, type Db } from "mongodb";
import { z } from "zod";
import { collection } from "../../lib/db/collections";
import { budgetPackageSchema } from "../../lib/db/schemas";
import { field, OfficeError, recordId } from "../office/input";
import { propertyTypes } from "../office/model";

export async function saveBudgetPackage(db: Db, id: string | undefined, form: FormData) {
  const records = collection(db, "budgetPackages");
  const _id = id ? new ObjectId(recordId.parse(id)) : undefined;
  const existing = _id ? await records.findOne({ _id }) : null;
  if (_id && !existing) throw new OfficeError("Budget package not found.");
  const expectedVersion = existing ? z.coerce.number().int().positive().parse(field(form, "version")) : 0;
  if (existing && expectedVersion !== existing.version) throw new OfficeError("Pricing has changed. Reload the package before editing.");
  const lines = (name: string) => field(form, name).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const number = (name: string) => Number(field(form, name));
  const now = new Date();
  const next = budgetPackageSchema.parse({
    slug: field(form, "slug"), name: field(form, "name"), description: field(form, "description"),
    ratePerSqFt: number("ratePerSqFt"), minimumCost: number("minimumCost"),
    lowerBps: number("lowerBps"), upperBps: number("upperBps"),
    displayOrder: number("displayOrder"), inclusions: lines("inclusions"),
    propertyTypes: z.array(z.enum(propertyTypes)).parse(form.getAll("propertyTypes")),
    active: field(form, "active") === "on", isDemo: field(form, "isDemo") === "on",
    scopeOptions: lines("scopeOptions").map((line) => {
      const [key, label, multiplier] = z.tuple([z.string(), z.string(), z.string()]).parse(line.split("|").map((part) => part.trim()));
      return { key, label, multiplierBps: Number(multiplier) };
    }),
    createdAt: existing?.createdAt ?? now, updatedAt: now, version: expectedVersion + 1,
  });
  try {
    if (!_id) await records.insertOne(next);
    else if (!(await records.replaceOne({ _id, version: expectedVersion }, next)).matchedCount) {
      throw new OfficeError("Pricing has changed. Reload the package before editing.");
    }
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) throw new OfficeError("That package slug is already in use.");
    throw error;
  }
}
