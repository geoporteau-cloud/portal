import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Placement } from "@/lib/models";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";

/* What a candidate sees about internships: their consent, whether they qualify, and their own placements. No GIC notes. */
export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const profile = await CandidateProfile.findOne({ user: session.id }).select("placementConsentAt verifiedScore integrity").lean();
  const list = await Placement.find({ candidate: session.id, stage: { $ne: "Shortlisted" } }).populate("institute", "name city country").sort({ updatedAt: -1 }).lean();
  return Response.json({
    consent: !!profile.placementConsentAt,
    qualifies: (profile.verifiedScore ?? 0) >= ELIGIBLE_MIN_SCORE && profile.integrity === "Clear",
    min: ELIGIBLE_MIN_SCORE,
    placements: list.filter((p) => p.institute).map((p) => ({ id: String(p._id), stage: p.stage, role: p.role, startDate: p.startDate, institute: p.institute.name, place: [p.institute.city, p.institute.country].filter(Boolean).join(", "), updatedAt: p.updatedAt })),
  });
});
