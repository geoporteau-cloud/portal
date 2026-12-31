import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Doc, ConsultantProfile, AuditLog, Placement, Booking, Enrolment } from "@/lib/models";
import { funnel, eligibleProfiles, PENDING_ENTRY, ACTIVE_STAGES, BOOKING_VIEWS } from "@/lib/admin";
import { DOC_OPEN } from "@/lib/status";

export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const [f, flagged, pendingAcad, consultants, listed, openPlacements, eligible, recent, upcoming, due, requests] = await Promise.all([
    funnel(),
    Doc.countDocuments({ status: { $in: DOC_OPEN } }),
    CandidateProfile.countDocuments(PENDING_ENTRY),
    ConsultantProfile.countDocuments({}),
    ConsultantProfile.countDocuments({ listed: true }),
    Placement.countDocuments({ stage: { $in: ACTIVE_STAGES } }),
    eligibleProfiles().then((a) => a.length),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    Booking.countDocuments(BOOKING_VIEWS.upcoming()),
    Booking.countDocuments(BOOKING_VIEWS.due()),
    Enrolment.countDocuments({ status: "Requested" }),
  ]);
  const bands = await CandidateProfile.aggregate([
    { $match: { verifiedScore: { $ne: null } } },
    { $group: { _id: { $cond: [{ $eq: ["$integrity", "Flagged"] }, "Red", { $cond: [{ $gte: ["$verifiedScore", 75] }, "Green", { $cond: [{ $gte: ["$verifiedScore", 50] }, "Amber", "Red"] }] }] }, n: { $sum: 1 } } },
  ]);
  return Response.json({
    funnel: f,
    bands: Object.fromEntries(["Green", "Amber", "Red"].map((k) => [k, bands.find((b) => b._id === k)?.n || 0])),
    queues: { documents: flagged, pendingAcademics: pendingAcad, openPlacements, eligible, upcoming, scorecardsDue: due, courseRequests: requests },
    consultants: { total: consultants, listed },
    recent: recent.map((a) => ({ at: a.createdAt, admin: a.adminName, action: a.action, target: a.target, detail: a.detail })),
  });
});
