import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ObjectId } from "mongodb";
import { dashboardOverview } from "../features/analytics/read";
import { csvCell, leadExport } from "../features/office/export";
import { indiaDayStart, overviewRange, reportRange } from "../features/office/range";
import { listConsultations, listLeads, officeFilters } from "../features/office/read";
import { createMongoClient } from "../lib/db/client";
import { collection } from "../lib/db/collections";
import { initializeDatabase } from "../lib/db/initialize";
import { consultationSchema, leadSchema, projectSchema } from "../lib/db/schemas";

const now = new Date("2027-01-04T08:00:00.000Z");

test("report dates use IST calendar boundaries and reject invalid or excessive ranges", () => {
  const range = reportRange("2027-01-01", "2027-01-03");
  assert.equal(range.days, 3);
  assert.equal(range.startAt?.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(range.endAt?.toISOString(), "2027-01-03T18:30:00.000Z");
  assert.equal(overviewRange(undefined, undefined, now).days, 30);
  assert.ok(reportRange("2027-01-05", "2027-01-01").error);
  assert.ok(reportRange("2027-02-30", "2027-03-05").error);
  assert.ok(reportRange("2026-01-01", "2027-01-03").error);
});

test("CSV quotes fields and neutralizes formula prefixes including after whitespace", () => {
  assert.equal(csvCell('Room "A", Pune'), '"Room ""A"", Pune"');
  for (const value of ["=1+1", " +123", "-42", "@SUM(A1)", "\tX", "\r", "\nX", "\u00a0＝1"]) {
    assert.equal(csvCell(value), '"' + "'" + value + '"');
  }
});

const uri = process.env.FORMA_TEST_MONGODB_URI;
test("MongoDB overview, cursor traversal and filtered CSV agree with known fixtures", {
  skip: uri ? false : "Configure FORMA_TEST_MONGODB_URI for isolated integration tests.",
}, async () => {
  if (!uri) return;
  const client = createMongoClient(uri);
  const db = client.db("forma_phase6_" + randomUUID().replaceAll("-", "") + "_test");
  try {
    await client.connect();
    await initializeDatabase(db);
    const dates = { createdAt: now, updatedAt: now };
    const period = { from: "2027-01-01", days: 3, startAt: indiaDayStart("2027-01-01"), endAt: indiaDayStart("2027-01-04") };
    const empty = await dashboardOverview(db, period, now);
    assert.equal(empty.total, 0);
    assert.equal(empty.conversionRate, 0);
    assert.deepEqual(empty.trend.map(({ count }) => count), [0, 0, 0]);

    const contact = { name: "Fictional customer", phone: "+919000000001", email: "fictional@example.test" };
    const lead = { ...dates, ...contact, propertyType: "Apartment", location: "Pune", areaSqFt: 600,
      budgetBand: "discuss", timeline: "Later", contactConsent: true, consentAt: now, source: "website" };
    await collection(db, "leads").insertMany([
      leadSchema.parse({ ...lead, reference: "R-NEW", name: "=1+1", createdAt: period.startAt, requirements: "PRIVATE-NOT-EXPORTED" }),
      leadSchema.parse({ ...lead, reference: "R-QUALIFIED", source: "manual", status: "Qualified",
        createdAt: new Date("2027-01-02T18:30:00Z"), followUpAt: now }),
      leadSchema.parse({ ...lead, reference: "R-CONVERTED", status: "Converted", createdAt: period.startAt, followUpAt: now }),
      leadSchema.parse({ ...lead, reference: "R-ARCHIVED", status: "Converted", createdAt: period.startAt, archivedAt: now }),
      leadSchema.parse({ ...lead, reference: "R-NEXT", createdAt: period.endAt, followUpAt: now }),
      leadSchema.parse({ ...lead, reference: "R-PREVIOUS", createdAt: new Date(period.startAt.getTime() - 1) }),
    ]);
    const future = new Date("2027-01-10T08:00:00Z");
    const end = new Date("2027-01-10T08:30:00Z");
    const past = new Date("2027-01-03T08:00:00Z");
    const request = { ...dates, ...contact, typeKey: "online", typeLabel: "Online", requestedStartAt: future,
      location: "Pune", requirements: "Fictional request" };
    await collection(db, "consultations").insertMany([
      consultationSchema.parse({ ...request, reference: "C-PENDING" }),
      consultationSchema.parse({ ...request, reference: "C-BOOKED", status: "Confirmed", confirmedStartAt: future, confirmedEndAt: end }),
      consultationSchema.parse({ ...request, reference: "C-CHANGED", status: "Rescheduled", confirmedStartAt: future, confirmedEndAt: end }),
      consultationSchema.parse({ ...request, reference: "C-PAST", status: "Confirmed", confirmedStartAt: past, confirmedEndAt: period.endAt }),
    ]);
    const project = { ...dates, title: "Fictional project", shortDescription: "Demo", detailedDescription: "Demo",
      categoryId: new ObjectId(), propertyType: "Apartment" };
    await collection(db, "projects").insertMany([
      projectSchema.parse({ ...project, slug: "draft-demo" }),
      projectSchema.parse({ ...project, slug: "published-demo", status: "published",
        cover: { localPath: "/images/demo.webp", alt: "Demo" } }),
    ]);
    const overview = await dashboardOverview(db, period, now);
    assert.deepEqual([overview.total, overview.newCount, overview.qualified, overview.converted], [3, 1, 1, 1]);
    assert.equal(overview.conversionRate.toFixed(1), "33.3");
    assert.deepEqual([overview.pending, overview.upcomingCount, overview.published], [1, 2, 1]);
    assert.deepEqual(overview.trend.map(({ count }) => count), [2, 0, 1]);
    assert.deepEqual(overview.source.map(({ count }) => count), [2, 1]);
    assert.deepEqual(overview.followUps.map(({ reference }) => reference).sort(), ["R-NEXT", "R-QUALIFIED"]);
    assert.equal(overview.recent.length, 3);
    assert.equal(overview.schedule.length, 2);

    const filter = officeFilters({ from: "2027-01-01", to: "2027-01-03", source: "website", budget: "discuss", status: "New", q: "=1+" });
    assert.deepEqual((await listLeads(db, filter)).items.map(({ reference }) => reference), ["R-NEW"]);
    const csv = await new Response(leadExport(db, filter)).text();
    assert.equal(csv.trimEnd().split("\r\n").length, 2);
    assert.ok(csv.includes('"R-NEW","\'=1+1","\'+919000000001"'));
    assert.doesNotMatch(csv, /R-ARCHIVED|R-CONVERTED|PRIVATE-NOT-EXPORTED/);
    assert.equal((await listConsultations(db, officeFilters({ from: "2027-01-10", to: "2027-01-10", q: "Pune" }))).items.length, 3);

    await collection(db, "leads").insertMany(Array.from({ length: 45 }, (_, i) =>
      leadSchema.parse({ ...lead, reference: "PAGE-" + i, name: "Paging fixture" })));
    for (const sort of ["oldest", "newest"]) {
      const query = { q: "paging fixture", sort };
      const page1 = await listLeads(db, officeFilters(query));
      const page2 = await listLeads(db, officeFilters({ ...query, cursor: page1.next }));
      const page3 = await listLeads(db, officeFilters({ ...query, cursor: page2.next }));
      assert.deepEqual([page1.items.length, page2.items.length, page3.items.length], [20, 20, 5]);
      assert.equal(new Set([...page1.items, ...page2.items, ...page3.items].map(({ reference }) => reference)).size, 45);
      const previous = await listLeads(db, officeFilters({ ...query, cursor: page2.previous }));
      assert.deepEqual(previous.items.map(({ reference }) => reference), page1.items.map(({ reference }) => reference));
      const exportText = await new Response(leadExport(db, officeFilters({ ...query, cursor: page1.next }))).text();
      assert.equal(exportText.trimEnd().split("\r\n").length, 46);
    }
  } finally {
    try { await db.dropDatabase(); } finally { await client.close(); }
  }
});
