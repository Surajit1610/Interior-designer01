import { ObjectId } from "mongodb";

export const pageSize = 20;

export function parseCursor(value?: string) {
  const match = /^(before|after)\.(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\.([0-9a-f]{24})$/.exec(value ?? "");
  if (!match) return undefined;
  const at = new Date(match[2]);
  if (!Number.isFinite(at.getTime()) || at.toISOString() !== match[2]) return undefined;
  return { before: match[1] === "before", at, id: new ObjectId(match[3]) };
}

export function cursorPage<T extends { _id: ObjectId }>(
  rows: T[], cursor: ReturnType<typeof parseCursor>, date: (row: T) => Date,
) {
  const hasMore = rows.length > pageSize;
  const items = rows.slice(0, pageSize);
  if (cursor?.before) items.reverse();
  const first = items[0];
  const last = items.at(-1);
  const token = (direction: string, row: T) => [direction, date(row).toISOString(), row._id].join(".");
  return {
    items,
    previous: first && (cursor?.before ? hasMore : cursor) ? token("before", first) : undefined,
    next: last && (cursor?.before || hasMore) ? token("after", last) : undefined,
  };
}
