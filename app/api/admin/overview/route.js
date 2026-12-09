import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Doc, ConsultantProfile, AuditLog, Placement } from "@/lib/models";
import { funnel } from "@/lib/admin";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";

export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const [f, flagged, pendingAcad, consultants, listed, openPlacements, eligible, recent] = await Promise.all([
    funnel(),
    Doc.countDocuments({ status: "Flagged" }),
    CandidateProfile.countDocuments({ academics: { $elemMatch: { status: "Pending", result: { $nin: ["", null] } } } }),
    ConsultantProfile.countDocuments({}),
    ConsultantProfile.countDocuments({ listed: true }),
    Placement.countDocuments({ stage: { $in: ["Referred", "Interviewing", "Offer"] } }),
    CandidateProfile.countDocuments({ verifiedScore: { $gte: ELIGIBLE_MIN_SCORE }, integrity: "Clear", placementConsentAt: { $ne: null } }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const bands = await CandidateProfile.aggregate([
    { $match: { verifiedScore: { $ne: null } } },
    { $group: { _id: { $cond: [{ $eq: ["$integrity", "Flagged"] }, "Red", { $cond: [{ $gte: ["$verifiedScore", 75] }, "Green", { $cond: [{ $gte: ["$verifiedScore", 50] }, "Amber", "Red"] }] }] }, n: { $sum: 1 } } },
  ]);
  return Response.json({
    funnel: f,
    bands: Object.fromEntries(["Green", "Amber", "Red"].map((k) => [k, bands.find((b) => b._id === k)?.n || 0])),
    queues: { flaggedDocs: flagged, pendingAcademics: pendingAcad, openPlacements, eligible },
    consultants: { total: consultants, listed },
    recent: recent.map((a) => ({ at: a.createdAt, admin: a.adminName, action: a.action, target: a.target, detail: a.detail })),
  });
});
