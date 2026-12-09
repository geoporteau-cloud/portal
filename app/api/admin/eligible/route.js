import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Placement } from "@/lib/models";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";
import { band } from "@/lib/scoring";

/*
 * Candidates GIC may put forward for an internship: verified score at or above the threshold,
 * integrity clear, and they agreed to share their profile with partner institutes.
 */
export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const profiles = await CandidateProfile.find({ verifiedScore: { $gte: ELIGIBLE_MIN_SCORE }, integrity: "Clear", placementConsentAt: { $ne: null } })
    .select("user discipline targetCountry verifiedScore integrity").sort({ verifiedScore: -1 }).limit(300).lean();
  const placed = new Set((await Placement.find({ stage: "Placed", candidate: { $in: profiles.map((p) => p.user) } }).select("candidate").lean()).map((p) => String(p.candidate)));
  const users = await User.find({ _id: { $in: profiles.map((p) => p.user) } }).select("name memberId").lean();
  const um = Object.fromEntries(users.map((u) => [String(u._id), u]));
  return Response.json({
    min: ELIGIBLE_MIN_SCORE,
    candidates: profiles.filter((p) => um[String(p.user)] && !placed.has(String(p.user))).map((p) => ({
      id: String(p.user), name: um[String(p.user)].name, memberId: um[String(p.user)].memberId,
      discipline: p.discipline, targetCountry: p.targetCountry, verified: p.verifiedScore, band: band(p.verifiedScore, p.integrity),
    })),
  });
});
