export type Estimate = {
  packageSlug: string; packageName: string; scopeKey: string; scopeLabel: string;
  propertyType: string; areaSqFt: number; version: number; low: number; high: number; isDemo: boolean;
};

export type PackageOption = {
  slug: string; name: string; description: string; inclusions: string[]; propertyTypes?: string[];
  scopeOptions: { key: string; label: string }[]; isDemo: boolean;
};

export const estimateDisclaimer = "This is an approximate range. Final pricing depends on materials, design requirements, site conditions, and consultation.";
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const formatRupees = (value: number) => rupees.format(value);
