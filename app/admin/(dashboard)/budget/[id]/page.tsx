import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdminPage } from "../../../../../features/auth/authorization";
import { readAuthConfig } from "../../../../../features/auth/config";
import { savePackage } from "../../../../../features/budget/actions";
import { OfficeActionForm } from "../../../../../features/office/forms";
import { recordId } from "../../../../../features/office/input";
import { propertyTypes } from "../../../../../features/office/model";
import { collection, getDatabase } from "../../../../../lib/db";

export default async function BudgetEditor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const readonly = readAuthConfig().mode !== "standard";
  const isNew = id === "new";
  if ((!isNew && !recordId.safeParse(id).success) || (isNew && readonly)) notFound();
  const item = isNew ? null : await collection(await getDatabase(), "budgetPackages").findOne({ _id: new ObjectId(id) });
  if (!isNew && !item) notFound();
  return <>
    <Link className="cms-link" href="/admin/budget">Back to budget packages</Link>
    <h1>{item?.name ?? "New budget package"}</h1>
    {readonly && item ? <p>Read-only package · {item.ratePerSqFt} INR per sq ft.</p> :
      <OfficeActionForm action={savePackage.bind(null, isNew ? undefined : id)} label="Save package">
        <input type="hidden" name="version" value={item?.version ?? 0} />
        <div className="cms-fields">
          <label>Name<input name="name" maxLength={120} required defaultValue={item?.name} /></label>
          <label>Slug<input name="slug" maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" required defaultValue={item?.slug} /></label>
          <label className="cms-wide">Description<textarea name="description" maxLength={320} required defaultValue={item?.description} /></label>
          <label>Rate per sq ft (INR)<input type="number" name="ratePerSqFt" min={1} max={100000} required defaultValue={item?.ratePerSqFt} /></label>
          <label>Minimum project cost (INR)<input type="number" name="minimumCost" min={0} required defaultValue={item?.minimumCost ?? 0} /></label>
          <label>Lower range factor (basis points)<input type="number" name="lowerBps" min={1} max={100000} required defaultValue={item?.lowerBps ?? 9000} /></label>
          <label>Upper range factor (basis points)<input type="number" name="upperBps" min={1} max={100000} required defaultValue={item?.upperBps ?? 11500} /></label>
          <p className="cms-wide">10,000 basis points = 100%.</p>
          <label className="cms-wide">Scope options, one per line as key | label | multiplier in basis points<textarea name="scopeOptions" rows={4} required
            defaultValue={item?.scopeOptions.map((option) => `${option.key} | ${option.label} | ${option.multiplierBps}`).join("\n") ?? "design | Interior design | 10000"} /></label>
          <label className="cms-wide">Inclusions, one per line<textarea name="inclusions" rows={4} defaultValue={item?.inclusions.join("\n")} /></label>
          <fieldset className="cms-wide"><legend>Limit to property types. Leave all unchecked to allow any.</legend>
            <div className="cms-controls">{propertyTypes.map((type) => <label className="office-check" key={type}>
              <input name="propertyTypes" value={type} type="checkbox" defaultChecked={item?.propertyTypes?.includes(type)} />{type}
            </label>)}</div>
          </fieldset>
          <label>Display order<input type="number" name="displayOrder" min={0} defaultValue={item?.displayOrder ?? 0} /></label>
          <label className="office-check"><input name="active" type="checkbox" defaultChecked={item?.active} />Active</label>
          <label className="office-check"><input name="isDemo" type="checkbox" defaultChecked={item?.isDemo ?? true} />Fictional demo pricing</label>
        </div>
      </OfficeActionForm>}
  </>;
}
