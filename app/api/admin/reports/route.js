import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Booking, Placement, AiUsage, AuditLog } from "@/lib/models";
import { funnel } from "@/lib/admin";
import { DOMAINS } from "@/lib/scoring";

const avg = (a) => (a.length ? Math.round((a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10 : null);

export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const profiles = await CandidateProfile.find({}).select("discipline targetCountry rawScore verifiedScore domains user").lean();

  const group = (key) => {
    const m = new Map();
    for (const p of profiles) {
      const k = p[key] || "Not set";
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(p);
    }
    return [...m.entries()].map(([name, ps]) => ({
      name, members: ps.length,
      assessed: ps.filter((p) => p.rawScore != null).length,
      verified: ps.filter((p) => p.verifiedScore != null).length,
      avgRaw: avg(ps.filter((p) => p.rawScore != null).map((p) => p.rawScore)),
      avgVerified: avg(ps.filter((p) => p.verifiedScore != null).map((p) => p.verifiedScore)),
    })).sort((a, b) => b.members - a.members);
  };

  const domainAvg = DOMAINS.filter((d) => d.ai).map((d) => ({
    key: d.key, label: d.label, avg: avg(profiles.map((p) => p.domains?.[d.key]?.score).filter((x) => x != null)),
    n: profiles.filter((p) => p.domains?.[d.key]?.score != null).length,
  }));

  const since = new Date(Date.now() - 84 * 86400000);
  const bk = await Booking.find({ createdAt: { $gte: since }, status: { $ne: "Cancelled" } }).select("createdAt").lean();
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.now() - (11 - i) * 7 * 86400000);
    return { start, n: 0 };
  });
  for (const b of bk) {
    const idx = Math.min(11, Math.max(0, 11 - Math.floor((Date.now() - b.createdAt) / (7 * 86400000))));
    weeks[idx].n++;
  }

  const stages = await Placement.aggregate([{ $group: { _id: "$stage", n: { $sum: 1 } } }]);
  const usageSince = new Date(Date.now() - 30 * 86400000);
  const usage = await AiUsage.aggregate([
    { $match: { createdAt: { $gte: usageSince }, mock: { $ne: true } } },
    { $group: { _id: "$feature", calls: { $sum: 1 }, inTok: { $sum: "$inputTokens" }, outTok: { $sum: "$outputTokens" } } },
    { $sort: { calls: -1 } },
  ]);
  const pin = Number(process.env.AI_PRICE_IN_PER_MTOK) || null; // USD per million input tokens (set to enable the cost estimate)
  const pout = Number(process.env.AI_PRICE_OUT_PER_MTOK) || null;
  const aiUsage = usage.map((u) => ({
    feature: u._id, calls: u.calls, inputTokens: u.inTok, outputTokens: u.outTok,
    cost: pin != null && pout != null ? Math.round(((u.inTok * pin + u.outTok * pout) / 1e6) * 100) / 100 : null,
  }));

  const recent = await AuditLog.find().sort({ createdAt: -1 }).limit(40).lean();
  return Response.json({
    funnel: await funnel(),
    byDiscipline: group("discipline"), byCountry: group("targetCountry"), domainAvg,
    bookingsPerWeek: weeks.map((w) => ({ week: w.start, n: w.n })),
    placementStages: Object.fromEntries(stages.map((s) => [s._id, s.n])),
    aiUsage, aiCostEstimated: pin != null && pout != null, aiCostTotal: aiUsage.every((u) => u.cost != null) && aiUsage.length ? Math.round(aiUsage.reduce((s, u) => s + u.cost, 0) * 100) / 100 : null,
    audit: recent.map((a) => ({ at: a.createdAt, admin: a.adminName, action: a.action, target: a.target, detail: a.detail })),
  });
});
