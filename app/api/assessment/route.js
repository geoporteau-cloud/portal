import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, Doc, EnglishAttempt, TechnicalTest, TrainingPlan } from "@/lib/models";
import { DOMAINS, band, domainPoints } from "@/lib/scoring";
import { recompute, addDays } from "@/lib/assessment";
import { ENGLISH_COOLDOWN_DAYS, TEST_COOLDOWN_DAYS, TEST_QUESTIONS } from "@/lib/options";
import { aiReady } from "@/lib/ai";

/* Everything the candidate's Assessment page needs in one call. */
export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const scores = await recompute(session.id);
  const profile = await CandidateProfile.findOne({ user: session.id }).lean();
  const docs = await Doc.find({ user: session.id }).select("label fileName status aiCheck aiChecks createdAt").sort({ createdAt: -1 }).lean();
  const eng = await EnglishAttempt.find({ user: session.id }).sort({ createdAt: -1 }).limit(5).lean();
  const test = await TechnicalTest.findOne({ user: session.id }).sort({ createdAt: -1 }).lean();
  const plan = await TrainingPlan.findOne({ user: session.id }).sort({ createdAt: -1 }).select("createdAt provisional band").lean();

  const answered = test ? test.items.filter((i) => i.answeredIndex != null).length : 0;
  const technical = !test
    ? { state: "none" }
    : test.status === "active"
      ? { state: "active", answered, total: TEST_QUESTIONS }
      : { state: addDays(test.completedAt, TEST_COOLDOWN_DAYS) > new Date() ? "cooldown" : "none", completedAt: test.completedAt, retakeAt: addDays(test.completedAt, TEST_COOLDOWN_DAYS), score: test.score, ability: test.ability };
  const lastEng = eng[0];
  const english = {
    attempts: eng.map((a) => ({ id: String(a._id), createdAt: a.createdAt, score: a.score, band: a.band, scores: a.scores, wordCount: a.wordCount, feedback: a.feedback })),
    canRetakeAt: lastEng && addDays(lastEng.createdAt, ENGLISH_COOLDOWN_DAYS) > new Date() ? addDays(lastEng.createdAt, ENGLISH_COOLDOWN_DAYS) : null,
  };

  const sc = scores?.scorecard;
  return Response.json({
    aiReady: aiReady(),
    consent: !!profile.aiConsentAt,
    integrity: profile.integrity,
    domains: domainPoints(profile.domains).map((d) => ({ ...d, note: profile.domains?.[d.key]?.note || null, consultantScore: sc?.scores?.[d.key] ?? null })),
    review: profile.review || null,
    scores: { raw: scores.raw, consultant: scores.consultant, verified: scores.verified },
    band: scores.band,
    scorecard: sc ? { submittedAt: sc.submittedAt, strengths: sc.strengths, gaps: sc.gaps, recommendations: sc.recommendations } : null,
    docs: docs.map((d) => ({ id: String(d._id), label: d.label, fileName: d.fileName, status: d.status, checks: d.aiChecks, summary: d.aiCheck?.summary || null, flags: d.aiCheck?.flags || [], checkedAt: d.aiCheck?.ranAt || null })),
    english, technical,
    plan: plan ? { createdAt: plan.createdAt, provisional: plan.provisional, band: plan.band } : null,
    weights: DOMAINS.map((d) => ({ key: d.key, weight: d.weight })),
  });
});
