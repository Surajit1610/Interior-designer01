import { ObjectId, type Db } from "mongodb";
import { collection } from "../../lib/db/collections";
import { cursorPage, pageSize, parseCursor } from "./cursor";
import { field } from "./input";
import { budgetBands, consultationStatuses, defaultConsultationTypes, leadStatuses } from "./model";
import { reportRange } from "./range";

export { pageSize } from "./cursor";

export async function consultationTypes(db: Db) {
  const settings = await collection(db, "businessSettings").findOne({ _id: "studio" }, { projection: { consultationTypes: 1 } });
  return settings?.consultationTypes ?? defaultConsultationTypes;
}

export async function serviceChoices(db: Db) {
  const rows = await collection(db, "services").find({ active: true }, { projection: { slug: 1, name: 1 } })
    .sort({ displayOrder: 1, _id: 1 }).limit(60).toArray();
  return rows.map(({ slug, name }) => ({ key: slug, label: name }));
}

function literalSearch(search: string) {
  return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

export type OfficeQuery = Record<string, string | string[] | undefined>;

export function officeFilters(query: OfficeQuery) {
  const get = (key: string) => typeof query[key] === "string" ? query[key] : undefined;
  const inputSource = get("source");
  return {
    q: get("q")?.trim().slice(0, 80) ?? "", status: get("status") ?? "",
    source: inputSource === "manual" || inputSource === "website" ? inputSource : "",
    budget: budgetBands.find(([key]) => key === get("budget"))?.[0] ?? "",
    from: get("from"), to: get("to"), archived: get("archived") === "1",
    range: reportRange(get("from"), get("to")),
    direction: get("sort") === "oldest" ? 1 as const : -1 as const,
    cursor: parseCursor(get("cursor")),
  };
}

type Filters = ReturnType<typeof officeFilters>;

export function officeQueryString(query: OfficeQuery, cursor?: string) {
  const params = new URLSearchParams();
  for (const key of ["q", "status", "source", "budget", "from", "to", "sort", "archived"]) {
    const value = query[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  if (cursor) params.set("cursor", cursor);
  return params.size ? "?" + params.toString() : "";
}

function dateFilter(filters: Filters) {
  const { startAt, endAt } = filters.range;
  return startAt && endAt ? { $gte: startAt, $lt: endAt } : undefined;
}

export function leadCriteria(filters: Filters) {
  const q = filters.q ? literalSearch(filters.q) : undefined;
  const createdAt = dateFilter(filters);
  const status = leadStatuses.find((item) => item === filters.status);
  return {
    archivedAt: { $exists: filters.archived },
    ...(status ? { status } : {}), ...(filters.source ? { source: filters.source } : {}),
    ...(filters.budget ? { budgetBand: filters.budget } : {}), ...(createdAt ? { createdAt } : {}),
    ...(q ? { $or: [{ name: q }, { phone: q }, { email: q }, { reference: q }, { location: q }] } : {}),
  };
}

function cursorClause(key: "createdAt" | "requestedStartAt", filters: Filters, direction: 1 | -1) {
  const { cursor } = filters;
  if (!cursor) return {};
  const operator = direction === 1 ? "$gt" : "$lt";
  return { $or: [{ [key]: { [operator]: cursor.at } }, { [key]: cursor.at, _id: { [operator]: cursor.id } }] };
}

export async function listLeads(db: Db, filters: Filters) {
  const { cursor } = filters;
  const direction = cursor?.before ? (filters.direction === 1 ? -1 : 1) : filters.direction;
  const rows = filters.range.error ? [] : await collection(db, "leads").find(
    { $and: [leadCriteria(filters), cursorClause("createdAt", filters, direction)] },
    { projection: { reference: 1, name: 1, status: 1, budgetBand: 1, followUpAt: 1, createdAt: 1 } },
  ).sort({ createdAt: direction, _id: direction }).limit(pageSize + 1).toArray();
  return cursorPage(rows, cursor, (row) => row.createdAt);
}

export async function listConsultations(db: Db, filters: Filters) {
  const q = filters.q ? literalSearch(filters.q) : undefined;
  const dates = dateFilter(filters);
  const status = consultationStatuses.find((item) => item === filters.status);
  const { cursor } = filters;
  const direction = cursor?.before ? (filters.direction === 1 ? -1 : 1) : filters.direction;
  const rows = filters.range.error ? [] : await collection(db, "consultations").find({ $and: [
    ...(status ? [{ status }] : []),
    ...(q ? [{ $or: [{ name: q }, { phone: q }, { email: q }, { reference: q }, { location: q }] }] : []),
    ...(dates ? [{ $or: [{ confirmedStartAt: dates, status: { $in: ["Confirmed", "Rescheduled", "Completed"] as const } },
      { requestedStartAt: dates, status: { $in: ["Pending", "Cancelled"] as const } }] }] : []),
    cursorClause("requestedStartAt", filters, direction),
  ] }, { projection: { reference: 1, name: 1, status: 1, typeLabel: 1, requestedStartAt: 1, confirmedStartAt: 1 } })
    .sort({ requestedStartAt: direction, _id: direction }).limit(pageSize + 1).toArray();
  return cursorPage(rows, cursor, (row) => row.requestedStartAt);
}

export function historyPage(value: string | string[] | undefined) {
  const page = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(page) && page > 0 ? Math.min(page, 500) : 1;
}

export function historyForLead(db: Db, id: ObjectId, page: number) {
  return collection(db, "leadActivities").find({ leadId: id }).sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * pageSize).limit(pageSize + 1).toArray();
}

export function historyForConsultation(db: Db, id: ObjectId, page: number) {
  return collection(db, "consultationActivities").find({ consultationId: id }).sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * pageSize).limit(pageSize + 1).toArray();
}

export function leadReference(form: FormData) {
  return field(form, "leadReference").toUpperCase();
}
