import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Placement, Opportunity } from "@/lib/models";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";

/* What a candidate sees about internships: their consent, whether they qualify, and their own placements. No GIC notes. */
export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const profile = await CandidateProfile.findOne({ user: session.id }).select("placementConsentAt verifiedScore integrity discipline").lean();
  const list = await Placement.find({ candidate: session.id, stage: { $ne: "Shortlisted" } }).populate("institute", "name city country").sort({ updatedAt: -1 }).lean();
  const today = new Date(new Date().toISOString().slice(0, 10));
  const roles = await Opportunity.find({ open: true, $or: [{ deadline: null }, { deadline: { $gte: today } }] }).populate("institute", "name active").sort({ deadline: 1 }).limit(100).lean();
  return Response.json({
    roles: roles.filter((r) => r.institute?.active && (!r.disciplines?.length || r.disciplines.includes(profile.discipline))).map((r) => ({
      id: String(r._id), title: r.title, institute: r.institute.name, description: r.description, eligibility: r.eligibility, location: r.location, minScore: r.minScore, positions: r.positions, deadline: r.deadline, startDate: r.startDate,
      meetsScore: (profile.verifiedScore ?? 0) >= r.minScore,
    })),
    consent: !!profile.placementConsentAt,
    qualifies: (profile.verifiedScore ?? 0) >= ELIGIBLE_MIN_SCORE && profile.integrity === "Clear",
    min: ELIGIBLE_MIN_SCORE,
    placements: list.filter((p) => p.institute).map((p) => ({ id: String(p._id), stage: p.stage, role: p.role, startDate: p.startDate, institute: p.institute.name, place: [p.institute.city, p.institute.country].filter(Boolean).join(", "), updatedAt: p.updatedAt, steps: p.history.filter((h, i, all) => h.stage !== "Shortlisted" && h.stage !== all[i - 1]?.stage).map((h) => ({ stage: h.stage, at: h.at })) })),
  });
});
