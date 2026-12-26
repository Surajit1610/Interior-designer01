import type { Db, Filter } from "mongodb";
import { collection, type BusinessDocument } from "../../lib/db/collections";
import { leadStatuses } from "../office/model";
import { shiftDay } from "../office/range";
import { timeZone } from "../office/time";

type Period = { from: string; days: number; startAt: Date; endAt: Date };
type Count = { _id: string; count: number };
const listLimit = 5;

export async function dashboardOverview(db: Db, period: Period, now: Date) {
  const leads = collection(db, "leads");
  const consultations = collection(db, "consultations");
  const cohort = { archivedAt: { $exists: false }, createdAt: { $gte: period.startAt, $lt: period.endAt } };
  const due: Filter<BusinessDocument<"leads">> = {
    archivedAt: { $exists: false }, followUpAt: { $lte: now }, status: { $nin: ["Converted", "Lost"] },
  };
  const upcoming: Filter<BusinessDocument<"consultations">> = {
    status: { $in: ["Confirmed", "Rescheduled"] }, confirmedStartAt: { $gte: now },
  };
  const [facets, recent, followUps, schedule, pending, upcomingCount, published] = await Promise.all([
    leads.aggregate<{ status: Count[]; source: Count[]; trend: Count[] }>([
      { $match: cohort },
      { $project: { _id: 0, status: 1, source: 1, createdAt: 1 } },
      { $facet: {
        status: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        source: [{ $group: { _id: "$source", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }],
        trend: [{ $group: { _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: timeZone } }, count: { $sum: 1 } } }],
      } },
    ]).next(),
    leads.find(cohort, { projection: { name: 1, reference: 1, createdAt: 1, status: 1 } })
      .sort({ createdAt: -1, _id: -1 }).limit(listLimit).toArray(),
    leads.find(due, { projection: { name: 1, reference: 1, followUpAt: 1 } })
      .sort({ followUpAt: 1, _id: 1 }).limit(listLimit).toArray(),
    consultations.find(upcoming, { projection: { name: 1, reference: 1, confirmedStartAt: 1 } })
      .sort({ confirmedStartAt: 1, _id: 1 }).limit(listLimit).toArray(),
    consultations.countDocuments({ status: "Pending" }),
    consultations.countDocuments(upcoming),
    collection(db, "projects").countDocuments({ status: "published" }),
  ]);
  const counts = new Map(facets?.status.map(({ _id, count }) => [_id, count]));
  const daily = new Map(facets?.trend.map(({ _id, count }) => [_id, count]));
  const total = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
  const converted = counts.get("Converted") ?? 0;
  return {
    total, converted, pending, upcomingCount, published,
    newCount: counts.get("New") ?? 0, qualified: counts.get("Qualified") ?? 0,
    conversionRate: total ? (converted / total) * 100 : 0,
    status: leadStatuses.map((name) => ({ name, count: counts.get(name) ?? 0 })),
    source: (facets?.source ?? []).map(({ _id, count }) => ({ name: _id, count })),
    trend: Array.from({ length: period.days }, (_, index) => {
      const name = shiftDay(period.from, index);
      return { name, count: daily.get(name) ?? 0 };
    }),
    recent, followUps, schedule,
  };
}
