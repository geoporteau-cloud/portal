import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc, Booking } from "@/lib/models";
import { band } from "@/lib/scoring";
import { profileItems, percent } from "@/lib/profile";
import { PAGE_SIZE, memberFilter, duplicates } from "@/lib/admin";

/* Member register with filters and paging. The filters are in memberFilter (lib/admin.js). */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);

  const [uf, dup] = await Promise.all([memberFilter(sp), duplicates()]);

  const [total, users, registered] = await Promise.all([
    User.countDocuments(uf),
    User.find(uf).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).select("name email memberId emailVerified createdAt").lean(),
    User.countDocuments({ role: "candidate" }),
  ]);
  const ids = users.map((u) => u._id);
  const [profiles, docs, bookings] = await Promise.all([
    CandidateProfile.find({ user: { $in: ids } }).select("user discipline targetCountry university experience phone academics rawScore verifiedScore integrity").lean(),
    Doc.find({ user: { $in: ids } }).select("user label status").lean(),
    Booking.aggregate([{ $match: { candidate: { $in: ids }, status: { $ne: "Cancelled" } } }, { $group: { _id: "$candidate", n: { $sum: 1 } } }]),
  ]);
  const pm = Object.fromEntries(profiles.map((p) => [String(p.user), p]));
  const bm = Object.fromEntries(bookings.map((d) => [String(d._id), d.n]));

  return Response.json({
    total, registered, duplicates: dup.size, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    members: users.map((u) => {
      const p = pm[String(u._id)] || {};
      const mine = docs.filter((d) => String(d.user) === String(u._id));
      return {
        id: String(u._id), memberId: u.memberId, name: u.name, email: u.email, emailVerified: u.emailVerified, joined: u.createdAt,
        discipline: p.discipline, targetCountry: p.targetCountry, raw: p.rawScore ?? null, verified: p.verifiedScore ?? null,
        band: band(p.verifiedScore ?? null, p.integrity), integrity: p.integrity || "Clear",
        docs: mine.length, completeness: percent(profileItems(u, p, mine)), duplicate: dup.has(String(u._id)), bookings: bm[String(u._id)] || 0,
      };
    }),
  });
});
