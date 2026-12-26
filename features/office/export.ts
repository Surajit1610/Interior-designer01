import type { Db } from "mongodb";
import { collection } from "../../lib/db/collections";
import { budgetBands } from "./model";
import { leadCriteria, type officeFilters } from "./read";

export function csvCell(value: string | number | undefined) {
  const raw = String(value ?? "");
  const text = /^[\t\r\n]|^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(raw) ? "'" + raw : raw;
  return '"' + text.replaceAll('"', '""') + '"';
}

function csvLine(values: (string | number | undefined)[]) {
  return values.map(csvCell).join(",") + "\r\n";
}

export function leadExport(db: Db, filters: ReturnType<typeof officeFilters>) {
  if (filters.range.error) throw new Error(filters.range.error);
  const cursor = collection(db, "leads").find(leadCriteria(filters), {
    projection: { _id: 0, reference: 1, name: 1, phone: 1, email: 1, status: 1,
      source: 1, location: 1, budgetBand: 1, createdAt: 1, followUpAt: 1 },
    batchSize: 100,
  }).sort({ createdAt: filters.direction, _id: filters.direction });
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("\uFEFF" + csvLine([
        "Reference", "Name", "Phone", "Email", "Status", "Source", "Location", "Budget", "Created (UTC)", "Follow-up (UTC)",
      ])));
    },
    async pull(controller) {
      try {
        const row = await cursor.next();
        if (!row) {
          await cursor.close();
          controller.close();
          return;
        }
        const budget = budgetBands.find(([key]) => key === row.budgetBand)?.[1] ?? row.budgetBand;
        controller.enqueue(encoder.encode(csvLine([row.reference, row.name, row.phone, row.email,
          row.status, row.source, row.location, budget, row.createdAt.toISOString(), row.followUpAt?.toISOString()])));
      } catch (error) {
        await cursor.close().catch(() => {});
        controller.error(error);
      }
    },
    async cancel() {
      await cursor.close();
    },
  });
}
