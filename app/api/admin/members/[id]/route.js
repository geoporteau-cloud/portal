import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc, Booking, Scorecard, Placement, TrainingPlan, EnglishAttempt, TechnicalTest } from "@/lib/models";
import { band, domainPoints } from "@/lib/scoring";
import { audit } from "@/lib/admin";
import { recompute } from "@/lib/assessment";

async function load(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  const user = await User.findOne({ _id: id, role: "candidate" }).select("name email memberId emailVerified createdAt").lean();
  return user;
}

/* Everything GIC knows about one member, in one place. */
export const GET = route(async (_req, { params }) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const user = await load(id);
  if (!user) return bad("Member not found.", 404);
  const [profile, docs, bookings, cards, placements, plan, eng, test] = await Promise.all([
    CandidateProfile.findOne({ user: id }).lean(),
    Doc.find({ user: id }).select("label fileName status aiCheck createdAt").sort({ createdAt: -1 }).lean(),
    Booking.find({ candidate: id }).populate("consultant", "name").sort({ start: -1 }).lean(),
    Scorecard.find({ candidate: id }).sort({ submittedAt: -1 }).lean(),
    Placement.find({ candidate: id }).populate("institute", "name").sort({ updatedAt: -1 }).lean(),
    TrainingPlan.findOne({ user: id }).sort({ createdAt: -1 }).select("createdAt provisional band").lean(),
    EnglishAttempt.findOne({ user: id }).sort({ createdAt: -1 }).select("band score createdAt").lean(),
    TechnicalTest.findOne({ user: id, status: "completed" }).sort({ completedAt: -1 }).select("score completedAt").lean(),
  ]);
  const card = cards[0];
  return Response.json({
    user: { ...user, id: String(user._id), _id: undefined },
    profile: { ...profile, _id: undefined, user: undefined },
    band: band(profile.verifiedScore ?? profile.rawScore, profile.integrity),
    domains: domainPoints(profile.domains).map((d) => ({ ...d, note: profile.domains?.[d.key]?.note || null, consultant: card?.scores?.[d.key] ?? null })),
    docs: docs.map((d) => ({ id: String(d._id), label: d.label, fileName: d.fileName, status: d.status, summary: d.aiCheck?.summary || null, flags: d.aiCheck?.flags || [] })),
    bookings: bookings.map((b) => ({ id: String(b._id), start: b.start, minutes: b.minutes, status: b.status, consultant: b.consultant?.name })),
    scorecards: cards.map((c) => ({ total: c.total, submittedAt: c.submittedAt, strengths: c.strengths, gaps: c.gaps, notes: c.notes })),
    placements: placements.map((p) => ({ id: String(p._id), institute: p.institute?.name, role: p.role, stage: p.stage, updatedAt: p.updatedAt })),
    plan, english: eng, technical: test,
  });
});

const schema = z.object({
  adminNote: z.string().max(4000).optional(),
  integrity: z.enum(["Clear", "Hold", "Flagged"]).optional(),
});

/* Admins can add a private note and set the integrity status. Everything else comes from the member or the AI. */
export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const id = (await params).id;
  const user = await load(id);
  if (!user) return bad("Member not found.", 404);
  const d = schema.parse(await req.json());
  const set = {};
  if (d.adminNote !== undefined) set.adminNote = d.adminNote;
  if (d.integrity) set.integrity = d.integrity;
  if (!Object.keys(set).length) return bad("Nothing to change.");
  await CandidateProfile.updateOne({ user: id }, { $set: set });
  if (d.integrity) { await recompute(id); await audit(session, "member.integrity", user.memberId, `Set to ${d.integrity}`); }
  if (d.adminNote !== undefined) await audit(session, "member.note", user.memberId, "Note updated");
  return Response.json({ ok: true });
});
