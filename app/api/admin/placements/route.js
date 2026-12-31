import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Institute, Placement, Opportunity, PLACEMENT_STAGES } from "@/lib/models";
import { audit, ACTIVE_STAGES } from "@/lib/admin";
import { ELIGIBLE_MIN_SCORE } from "@/lib/options";

/* The internship pipeline: every placement with candidate and institute. */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const f = {};
  if (PLACEMENT_STAGES.includes(sp.get("stage"))) f.stage = sp.get("stage");
  if (sp.get("stage") === "active") f.stage = { $in: ACTIVE_STAGES };
  if (mongoose.isValidObjectId(sp.get("institute"))) f.institute = sp.get("institute");
  const list = await Placement.find(f).sort({ updatedAt: -1 }).limit(500).populate("candidate", "name memberId").populate("institute", "name").lean();
  const profiles = await CandidateProfile.find({ user: { $in: list.map((p) => p.candidate?._id) } }).select("user discipline verifiedScore").lean();
  const pm = Object.fromEntries(profiles.map((p) => [String(p.user), p]));
  return Response.json({
    stages: PLACEMENT_STAGES,
    placements: list.filter((p) => p.candidate && p.institute).map((p) => ({
      id: String(p._id), stage: p.stage, role: p.role, startDate: p.startDate, notes: p.notes, updatedAt: p.updatedAt, history: p.history,
      candidate: { id: String(p.candidate._id), name: p.candidate.name, memberId: p.candidate.memberId, discipline: pm[String(p.candidate._id)]?.discipline, verified: pm[String(p.candidate._id)]?.verifiedScore ?? null },
      institute: { id: String(p.institute._id), name: p.institute.name },
    })),
  });
});

const schema = z.object({
  candidateId: z.string(),
  instituteId: z.string().optional().default(""),
  opportunityId: z.string().optional().default(""),
  role: z.string().trim().max(160).optional().default(""),
  notes: z.string().max(3000).optional().default(""),
});

/* Puts a candidate forward to an institute. The candidate must have agreed to share their profile. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const d = schema.parse(await req.json());
  let opp = null;
  if (d.opportunityId) {
    opp = mongoose.isValidObjectId(d.opportunityId) ? await Opportunity.findById(d.opportunityId).lean() : null;
    if (!opp) return bad("Opportunity not found.", 404);
    if (!opp.open || (opp.deadline && opp.deadline < new Date(new Date().toISOString().slice(0, 10)))) return bad("This opportunity is closed.");
    d.instituteId = String(opp.institute);
    d.role ||= opp.title;
  }
  if (!mongoose.isValidObjectId(d.candidateId) || !mongoose.isValidObjectId(d.instituteId)) return bad("Candidate or institute not found.", 404);
  const [user, profile, inst] = await Promise.all([
    User.findOne({ _id: d.candidateId, role: "candidate" }).select("name memberId").lean(),
    CandidateProfile.findOne({ user: d.candidateId }).lean(),
    Institute.findById(d.instituteId).lean(),
  ]);
  if (!user || !profile || !inst) return bad("Candidate or institute not found.", 404);
  if (!inst.active) return bad("This institute is inactive.");
  if (!profile.placementConsentAt) return bad("This candidate has not agreed to share their profile with partner institutes.");
  if (profile.integrity !== "Clear") return bad("This candidate has an integrity hold or flag.");
  if ((profile.verifiedScore ?? 0) < ELIGIBLE_MIN_SCORE) return bad(`The candidate's verified score is below ${ELIGIBLE_MIN_SCORE}.`);
  if (opp && profile.verifiedScore < opp.minScore) return bad(`This role needs a verified score of ${opp.minScore} or more.`);
  if (opp && (await Placement.countDocuments({ opportunity: opp._id, stage: "Placed" })) >= opp.positions) return bad("All positions for this role are filled.");
  if (await Placement.exists({ candidate: d.candidateId, institute: d.instituteId })) return bad("This candidate is already in the pipeline for this institute.", 409);

  const p = await Placement.create({
    candidate: d.candidateId, institute: d.instituteId, opportunity: opp?._id, role: d.role, notes: d.notes, stage: "Shortlisted",
    history: [{ stage: "Shortlisted", at: new Date(), by: session.name }],
  });
  await audit(session, "placement.create", user.memberId, `${inst.name}${d.role ? " · " + d.role : ""}`);
  return Response.json({ ok: true, id: String(p._id) });
});
