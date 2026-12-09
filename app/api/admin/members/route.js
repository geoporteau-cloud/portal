import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc, Booking } from "@/lib/models";
import { band } from "@/lib/scoring";
import { esc, PAGE_SIZE } from "@/lib/admin";

/* Member register with filters and paging. Filters: q, discipline, country, stage, band, integrity, page. */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") || "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.get("page")) || 1);

  const pf = {};
  if (sp.get("discipline")) pf.discipline = sp.get("discipline");
  if (sp.get("country")) pf.targetCountry = sp.get("country");
  if (["Clear", "Hold", "Flagged"].includes(sp.get("integrity"))) pf.integrity = sp.get("integrity");
  const stage = sp.get("stage");
  if (stage === "Not assessed") pf.rawScore = null;
  if (stage === "AI assessed") { pf.rawScore = { $ne: null }; pf.verifiedScore = null; }
  if (stage === "Verified") pf.verifiedScore = { $ne: null };
  const b = sp.get("band");
  if (b === "Green") pf.verifiedScore = { $gte: 75 };
  if (b === "Amber") pf.verifiedScore = { $gte: 50, $lt: 75 };
  if (b === "Red") pf.$or = [{ verifiedScore: { $lt: 50, $ne: null } }, { integrity: "Flagged" }];

  const uf = { role: "candidate" };
  if (q) { const rx = new RegExp(esc(q), "i"); uf.$or = [{ name: rx }, { email: rx }, { memberId: rx }]; }
  if (Object.keys(pf).length) {
    const ids = await CandidateProfile.find(pf).distinct("user");
    uf._id = { $in: ids };
  }

  const [total, users, registered] = await Promise.all([
    User.countDocuments(uf),
    User.find(uf).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).select("name email memberId emailVerified createdAt").lean(),
    User.countDocuments({ role: "candidate" }),
  ]);
  const ids = users.map((u) => u._id);
  const [profiles, docs, bookings] = await Promise.all([
    CandidateProfile.find({ user: { $in: ids } }).select("user discipline targetCountry rawScore verifiedScore integrity").lean(),
    Doc.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: "$user", n: { $sum: 1 } } }]),
    Booking.aggregate([{ $match: { candidate: { $in: ids }, status: { $ne: "Cancelled" } } }, { $group: { _id: "$candidate", n: { $sum: 1 } } }]),
  ]);
  const pm = Object.fromEntries(profiles.map((p) => [String(p.user), p]));
  const dm = Object.fromEntries(docs.map((d) => [String(d._id), d.n]));
  const bm = Object.fromEntries(bookings.map((d) => [String(d._id), d.n]));

  return Response.json({
    total, registered, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    members: users.map((u) => {
      const p = pm[String(u._id)] || {};
      return {
        id: String(u._id), memberId: u.memberId, name: u.name, email: u.email, emailVerified: u.emailVerified, joined: u.createdAt,
        discipline: p.discipline, targetCountry: p.targetCountry, raw: p.rawScore ?? null, verified: p.verifiedScore ?? null,
        band: band(p.verifiedScore ?? null, p.integrity), integrity: p.integrity || "Clear",
        docs: dm[String(u._id)] || 0, bookings: bm[String(u._id)] || 0,
      };
    }),
  });
});
