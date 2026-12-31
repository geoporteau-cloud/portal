import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking, User, CandidateProfile, Doc, EnglishAttempt, TechnicalTest, Scorecard, ScorecardDraft } from "@/lib/models";
import { DOMAINS, domainPoints } from "@/lib/scoring";

/* The prep pack: everything the AI engine found, for the consultant of a booked session only. */
export const GET = route(async (_req, { params }) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const id = (await params).bookingId;
  if (!mongoose.isValidObjectId(id)) return bad("Session not found.", 404);
  const booking = await Booking.findOne({ _id: id, consultant: session.id, status: { $in: ["Confirmed", "Completed"] } }).lean();
  if (!booking) return bad("Session not found.", 404);

  const cid = booking.candidate;
  const [user, profile, docs, eng, test, card, draft] = await Promise.all([
    User.findById(cid).select("name memberId").lean(),
    CandidateProfile.findOne({ user: cid }).lean(),
    Doc.find({ user: cid }).select("label fileName status aiCheck").sort({ createdAt: -1 }).lean(),
    EnglishAttempt.findOne({ user: cid }).sort({ createdAt: -1 }).lean(),
    TechnicalTest.findOne({ user: cid, status: "completed" }).sort({ completedAt: -1 }).lean(),
    Scorecard.findOne({ booking: id }).lean(),
    ScorecardDraft.findOne({ booking: id }).select("-_id scores strengths gaps recommendations notes updatedAt").lean(),
  ]);

  return Response.json({
    booking: { id, start: booking.start, minutes: booking.minutes, status: booking.status, meetingUrl: booking.meetingUrl || "", sessionStarted: new Date(booking.start) <= new Date() },
    candidate: { id: String(cid), name: user.name, memberId: user.memberId, discipline: profile.discipline, targetCountry: profile.targetCountry, university: profile.university, graduationYear: profile.graduationYear, experience: profile.experience, linkedin: profile.linkedin, integrity: profile.integrity },
    academics: (profile.academics || []).map((a) => ({ stage: a.stage, institution: a.institution, result: a.result, status: a.status })),
    docs: docs.map((d) => ({ id: String(d._id), label: d.label, fileName: d.fileName, status: d.status, summary: d.aiCheck?.summary || null, extracted: d.aiCheck?.extracted || [], flags: d.aiCheck?.flags || [] })),
    ai: {
      raw: profile.rawScore,
      domains: domainPoints(profile.domains).filter((d) => d.ai).map((d) => ({ key: d.key, label: d.label, score: d.score, note: profile.domains?.[d.key]?.note || null })),
      cvSummary: profile.review?.cvSummary || null,
      missing: profile.review?.missing || [],
      english: eng ? { band: eng.band, score: eng.score, scores: eng.scores, summary: eng.feedback?.summary, improvements: eng.feedback?.improvements } : null,
      technical: test ? { score: test.score, correct: test.items.filter((i) => i.correct).length, total: test.items.length, topicsMissed: test.items.filter((i) => !i.correct).map((i) => i.topic) } : null,
    },
    domains: DOMAINS.map(({ key, label, weight, ai, criteria }) => ({ key, label, weight, ai, criteria })),
    scorecard: card ? { scores: card.scores, total: card.total, strengths: card.strengths, gaps: card.gaps, recommendations: card.recommendations, notes: card.notes, submittedAt: card.submittedAt } : null,
    draft: card ? null : draft,
  });
});
