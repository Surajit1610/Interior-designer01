import type { ClientSession, Db } from "mongodb";
import { z } from "zod";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { field, OfficeError } from "../office/input";
import { propertyTypes } from "../office/model";
import type { Estimate, PackageOption } from "./model";

const key = z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const selectionSchema = z.object({
  packageSlug: key, scopeKey: key, propertyType: z.enum(propertyTypes),
  areaSqFt: z.coerce.number().int().min(1).max(1_000_000),
});
type Selection = z.output<typeof selectionSchema>;
type PricingPackage = BusinessDocument<"budgetPackages">;

export function estimateInput(form: FormData): Selection {
  return selectionSchema.parse({
    packageSlug: field(form, "packageSlug"), scopeKey: field(form, "scopeKey"),
    propertyType: field(form, "propertyType"), areaSqFt: field(form, "areaSqFt"),
  });
}

export function attachedEstimateInput(form: FormData, details: { propertyType: string; areaSqFt: number }) {
  const keys = ["estimatePackage", "estimateScope", "estimateVersion", "estimateArea", "estimateProperty"];
  if (!keys.some((name) => form.has(name))) return undefined;
  const selection = selectionSchema.parse({
    ...details, packageSlug: field(form, keys[0]), scopeKey: field(form, keys[1]),
  });
  const version = z.coerce.number().int().positive().max(1_000_000).parse(field(form, keys[2]));
  if (field(form, keys[3]) !== String(selection.areaSqFt) || field(form, keys[4]) !== selection.propertyType) {
    throw new OfficeError("The property type or area changed. Calculate a new estimate before submitting.");
  }
  return { selection, version };
}

export function calculateRange(pack: Pick<PricingPackage, "ratePerSqFt" | "minimumCost" | "lowerBps" | "upperBps">, area: number, scopeBps: number) {
  const basis = BigInt(10_000);
  const scaled = BigInt(area) * BigInt(pack.ratePerSqFt) * BigInt(scopeBps);
  const floor = BigInt(pack.minimumCost) * basis;
  const base = scaled > floor ? scaled : floor;
  const divisor = basis * basis;
  const round = (factor: number) => (base * BigInt(factor) + divisor / BigInt(2)) / divisor;
  const low = round(pack.lowerBps);
  const high = round(pack.upperBps);
  if (low > high || high > BigInt(1_000_000_000)) throw new OfficeError("This estimate is outside the supported range. Contact the studio.");
  return { low: Number(low), high: Number(high) };
}

export async function listEstimatePackages(db: Db): Promise<PackageOption[]> {
  const rows = await collection(db, "budgetPackages").find({ active: true }, {
    projection: { slug: 1, name: 1, description: 1, inclusions: 1, propertyTypes: 1, scopeOptions: 1, isDemo: 1 },
  }).sort({ displayOrder: 1, _id: 1 }).limit(40).toArray();
  return rows.map(({ slug, name, description, inclusions, propertyTypes, scopeOptions, isDemo }) => ({
    slug, name, description, inclusions, propertyTypes, isDemo,
    scopeOptions: scopeOptions.map(({ key, label }) => ({ key, label })),
  }));
}

export async function quoteEstimate(db: Db, selection: Selection, session?: ClientSession, expectedVersion?: number) {
  const pack = await collection(db, "budgetPackages").findOne({ slug: selection.packageSlug, active: true }, { session });
  if (!pack) throw new OfficeError("That package is unavailable. Choose an active package and calculate again.");
  if (expectedVersion !== undefined && pack.version !== expectedVersion) {
    throw new OfficeError("Pricing changed since you calculated this estimate. Calculate again and review the new range.");
  }
  if (pack.propertyTypes?.length && !pack.propertyTypes.includes(selection.propertyType)) {
    throw new OfficeError("That package is unavailable for this property type.");
  }
  const scope = pack.scopeOptions.find(({ key }) => key === selection.scopeKey);
  if (!scope) throw new OfficeError("Choose an available scope and calculate again.");
  const range = calculateRange(pack, selection.areaSqFt, scope.multiplierBps);
  const estimate: Estimate = { ...selection, ...range, packageName: pack.name, scopeLabel: scope.label, version: pack.version, isDemo: pack.isDemo };
  return {
    estimate,
    snapshot: {
      packageId: pack._id, version: pack.version, packageName: pack.name, ratePerSqFt: pack.ratePerSqFt,
      propertyType: selection.propertyType, areaSqFt: selection.areaSqFt, scope, minimumCost: pack.minimumCost,
      lowerBps: pack.lowerBps, upperBps: pack.upperBps, ...range, currency: "INR" as const,
      isDemo: pack.isDemo, calculatedAt: new Date(),
    },
  };
}
