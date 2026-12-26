"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../../components/ui/button";
import { MediaPicker } from "../media/picker";
import type { EditorValues, MediaChoice, SelectChoice } from "./admin-data";
import { saveContent } from "./actions";
import type { ContentSection } from "./model";

type Field = { name: string; label: string; required?: boolean; type?: "textarea" | "number" | "date" | "checkbox" | "select"; choices?: SelectChoice[] };
const fields: Record<ContentSection, Field[]> = {
  projects: [
    { name: "title", label: "Title", required: true }, { name: "slug", label: "Slug", required: true },
    { name: "categoryId", label: "Category", type: "select", required: true },
    { name: "propertyType", label: "Property type", required: true }, { name: "location", label: "Location" },
    { name: "areaSqFt", label: "Area (square feet)", type: "number" }, { name: "style", label: "Design style" },
    { name: "completionDate", label: "Completion date", type: "date" },
    { name: "shortDescription", label: "Short description", required: true, type: "textarea" },
    { name: "detailedDescription", label: "Detailed description", required: true, type: "textarea" },
    { name: "status", label: "Status", type: "select", required: true, choices: [{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }] },
    { name: "featured", label: "Featured", type: "checkbox" }, { name: "isDemo", label: "Fictional concept", type: "checkbox" },
  ],
  categories: [{ name: "name", label: "Name", required: true }, { name: "slug", label: "Slug", required: true }, { name: "description", label: "Description", type: "textarea" }],
  services: [
    { name: "name", label: "Name", required: true }, { name: "slug", label: "Slug", required: true },
    { name: "shortDescription", label: "Short description", required: true, type: "textarea" },
    { name: "detailedDescription", label: "Detailed description", required: true, type: "textarea" },
    { name: "features", label: "Inclusions, one per line", type: "textarea" }, { name: "active", label: "Active", type: "checkbox" },
  ],
  testimonials: [
    { name: "displayName", label: "Display name", required: true }, { name: "content", label: "Testimonial", required: true, type: "textarea" },
    { name: "rating", label: "Rating (1–5)", type: "number" }, { name: "projectId", label: "Related project", type: "select" },
    { name: "featured", label: "Featured", type: "checkbox" }, { name: "published", label: "Published", type: "checkbox" },
    { name: "isDemo", label: "Fictional testimonial", type: "checkbox" },
  ],
  settings: [
    { name: "name", label: "Business name", required: true }, { name: "description", label: "Business description", required: true, type: "textarea" },
    { name: "publicPhone", label: "Public phone (+ country code)" }, { name: "whatsappNumber", label: "WhatsApp (+ country code)" },
    { name: "publicEmail", label: "Public email" }, { name: "notificationEmail", label: "Notification email (private)" },
    { name: "address", label: "Address" }, { name: "openingHours", label: "Opening hours" }, { name: "mapUrl", label: "Google Maps URL" },
    { name: "socialLinks", label: "Social links, one per line as label | URL", type: "textarea" },
    { name: "consultationTypes", label: "Consultation types as key | label | minutes | active or inactive", type: "textarea" },
    { name: "spotlightProjectId", label: "Spotlight project", type: "select" },
    { name: "comparisonProjectId", label: "Before & After project", type: "select" },
  ],
};
const mediaFields: Record<ContentSection, [string, string, number][]> = {
  projects: [["cover", "Cover image", 1], ["gallery", "Project gallery", 30]],
  categories: [], services: [["image", "Service image", 1]], testimonials: [["image", "Customer image", 1]],
  settings: [["logo", "Logo", 1], ["before", "Before image", 1], ["after", "After image", 1]],
};

export function ContentEditor({ section, id, values, categories, projects, media, canUpload, readonly }: {
  section: ContentSection; id?: string; values: EditorValues; categories: SelectChoice[]; projects: SelectChoice[];
  media: MediaChoice[]; canUpload: boolean; readonly: boolean;
}) {
  const [result, action, pending] = useActionState(saveContent.bind(null, section, id), {});
  const [uploading, setUploading] = useState<string[]>([]);
  const { register } = useForm();
  const hasSeo = section === "projects" || section === "services" || section === "settings";
  const definition: Field[] = [
    ...fields[section],
    ...(section === "settings" ? [] : [{ name: "displayOrder", label: "Display order", type: "number" } as const]),
    ...(hasSeo ? [{ name: "seoTitle", label: "SEO title" }, { name: "seoDescription", label: "SEO description" }] : []),
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readonly || pending || uploading.length > 0) return;
    const native = event.nativeEvent as SubmitEvent;
    const data = new FormData(event.currentTarget, native.submitter);
    startTransition(() => action(data));
  }

  return <form className="cms-editor" action={action} onSubmit={submit}>
    <input type="hidden" name="revision" value={String(values.revision ?? "")} />
    {result.error && <p className="cms-error" role="alert">{result.error}</p>}
    <fieldset disabled={readonly || pending} className="cms-fields">
      {definition.map(({ name, label, type, required, choices }) => {
        const value = values[name];
        const text = typeof value === "string" ? value : name === "status" ? "draft" : "";
        const options = choices ?? (name === "categoryId" ? categories : projects);
        return <label key={name} className={type === "checkbox" ? "cms-check" : type === "textarea" ? "cms-wide" : undefined}>
          {type === "checkbox" ? <><input {...register(name)} type="checkbox" defaultChecked={value === true} />{label}</> : <>{label}
            {type === "textarea" ? <textarea {...register(name)} required={required} defaultValue={text} rows={4} />
              : type === "select" ? <select {...register(name)} required={required} defaultValue={text}>
                <option value="">Choose an option</option>
                {text && !options.some((option) => option.value === text) && <option value={text}>{text}</option>}
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
                : <input {...register(name)} required={required} type={type ?? "text"} defaultValue={text} min={type === "number" ? 0 : undefined} />}
          </>}
        </label>;
      })}
      {mediaFields[section].map(([name, label, limit]) => {
        const initial = values[name];
        return <MediaPicker key={name} name={name} label={label} limit={limit} initial={Array.isArray(initial) ? initial : []}
          choices={media} canUpload={canUpload} onBusy={(field, busy) => setUploading((items) => busy ? [...items, field] : items.filter((item) => item !== field))} />;
      })}
      {!readonly && <div className="cms-controls">
        <Button type="submit" disabled={uploading.length > 0}>{pending ? "Saving…" : "Save changes"}</Button>
        {section === "categories" && id && <Button type="submit" name="intent" value="delete" formNoValidate
          onClick={(event) => { if (!window.confirm("Delete this category?")) event.preventDefault(); }}>Delete category</Button>}
      </div>}
    </fieldset>
  </form>;
}
