import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Booking, ConsultantProfile } from "@/lib/models";

/* Basic member register for GIC admins. The full admin console is Phase 3. */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  const rx = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
  const users = await User.find({ role: "candidate", ...(rx ? { $or: [{ name: rx }, { email: rx }, { memberId: rx }] } : {}) })
    .sort({ createdAt: -1 })
    .limit(200)
    .select("name email memberId emailVerified createdAt")
    .lean();
  const profiles = await CandidateProfile.find({ user: { $in: users.map((u) => u._id) } }).select("user discipline targetCountry rawScore verifiedScore").lean();
  const pm = Object.fromEntries(profiles.map((p) => [String(p.user), p]));
  const [members, bookings, consultants] = await Promise.all([
    User.countDocuments({ role: "candidate" }),
    Booking.countDocuments({ status: { $ne: "Cancelled" } }),
    ConsultantProfile.countDocuments({ listed: true }),
  ]);
  return Response.json({
    stats: { members, bookings, consultants },
    members: users.map((u) => ({ ...u, _id: String(u._id), ...(pm[String(u._id)] || {}), user: undefined })),
  });
});
