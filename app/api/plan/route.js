import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, TrainingPlan, EnglishAttempt, Scorecard } from "@/lib/models";
import { buildPlan } from "@/lib/engine";
import { needConsent, guarded, recompute } from "@/lib/assessment";
import { tooMany, hit } from "@/lib/rateLimit";
import { notify } from "@/lib/notify";

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const plan = await TrainingPlan.findOne({ user: session.id }).sort({ createdAt: -1 }).lean();
  return Response.json({ plan });
});

/* Builds (or refreshes) the candidate's development plan from every score and piece of feedback so far. */
export const POST = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const noConsent = await needConsent(session.id);
  if (noConsent) return noConsent;
  if (tooMany(`aiplan:${session.id}`, 4)) return bad("You have generated several plans recently. Please try again later.", 429);

  const scores = await recompute(session.id);
  if (scores.raw == null) return bad("Finish the AI assessment first: technical test, English writing, and profile review.");
  hit(`aiplan:${session.id}`);

  const [user, profile, eng] = await Promise.all([
    User.findById(session.id).lean(),
    CandidateProfile.findOne({ user: session.id }).lean(),
    EnglishAttempt.findOne({ user: session.id }).sort({ createdAt: -1 }).lean(),
  ]);
  const sc = scores.scorecard;
  const domainScores = {};
  for (const k of ["technical", "english", "experience", "credentials"]) domainScores[k] = profile.domains?.[k]?.score ?? null;
  for (const k of ["communication", "readiness"]) domainScores[k] = sc?.scores?.[k] ?? null;
  // Where the consultant scored a domain, blend it with the AI score so the plan reflects the verified picture.
  for (const k of ["technical", "english", "experience", "credentials"]) if (sc?.scores?.[k] != null && domainScores[k] != null) domainScores[k] = Math.round(((domainScores[k] * 0.4 + sc.scores[k] * 0.6)) * 10) / 10;

  const feedback = [
    ...Object.values(profile.domains || {}).map((d) => d?.note).filter(Boolean),
    profile.review?.missing?.length ? "Gaps in profile: " + profile.review.missing.join("; ") : "",
    eng?.feedback?.improvements?.length ? "Writing improvements: " + eng.feedback.improvements.join("; ") : "",
    sc?.strengths ? "Consultant strengths: " + sc.strengths : "",
    sc?.gaps ? "Consultant gaps: " + sc.gaps : "",
    sc?.recommendations ? "Consultant recommendations (give these priority): " + sc.recommendations : "",
  ].filter(Boolean).join("\n");

  const provisional = scores.verified == null;
  return guarded(async () => {
    const content = await buildPlan({ user, profile, band: scores.band, domainScores, scores: { raw: scores.raw, consultant: scores.consultant, verified: scores.verified }, provisional, feedback });
    const plan = await TrainingPlan.create({ user: session.id, provisional, band: scores.band, basis: { domainScores, ...scores, scorecard: undefined }, content });
    await notify(session.id, { type: "training", title: provisional ? "Your provisional training plan is ready" : "Your training plan is ready", body: content.headline, link: "/candidate/plan" });
    return Response.json({ plan });
  });
});
