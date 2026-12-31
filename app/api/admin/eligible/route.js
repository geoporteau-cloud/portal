import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User } from "@/lib/models";
import { eligibleProfiles } from "@/lib/admin";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";
import { band } from "@/lib/scoring";

/* Candidates GIC may put forward for an internship. The rule itself is in lib/admin.js. */
export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const profiles = await eligibleProfiles();
  const users = await User.find({ _id: { $in: profiles.map((p) => p.user) } }).select("name memberId").lean();
  const um = Object.fromEntries(users.map((u) => [String(u._id), u]));
  return Response.json({
    min: ELIGIBLE_MIN_SCORE,
    candidates: profiles.filter((p) => um[String(p.user)]).map((p) => ({
      id: String(p.user), name: um[String(p.user)].name, memberId: um[String(p.user)].memberId,
      discipline: p.discipline, targetCountry: p.targetCountry, verified: p.verifiedScore, band: band(p.verifiedScore, p.integrity),
    })),
  });
});
