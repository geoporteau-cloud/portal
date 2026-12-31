import { CandidateProfile, Scorecard } from "./models";
import { notify } from "./notify";
import { AIUnavailable } from "./ai";
import { rawScore, finalScore, band } from "./scoring";
import { bad } from "./http";

/* Recomputes the three headline scores from the stored domain scores and the latest scorecard. */
export async function recompute(userId) {
  const profile = await CandidateProfile.findOne({ user: userId });
  if (!profile) return null;
  const raw = rawScore(profile.domains);
  const sc = await Scorecard.findOne({ candidate: userId }).sort({ submittedAt: -1 }).lean();
  const consultant = sc?.total ?? null;
  const firstRaw = profile.rawScore == null && raw != null;
  profile.rawScore = raw;
  profile.consultantScore = consultant;
  profile.verifiedScore = finalScore(raw, consultant);
  await profile.save();
  if (firstRaw) await notify(userId, { type: "assessment", title: "Your AI assessment is complete", body: `Your AI score is ${raw} / 100. See your feedback, then book a consultant to get your verified score.`, link: "/candidate/assessment", email: true });
  return { raw, consultant, verified: profile.verifiedScore, band: band(profile.verifiedScore ?? raw, profile.integrity), scorecard: sc };
}

/* Every AI endpoint needs the candidate's consent first (documents and answers go to the AI provider). */
export async function needConsent(userId) {
  const p = await CandidateProfile.findOne({ user: userId }).select("aiConsentAt").lean();
  return p?.aiConsentAt ? null : bad("Please accept the AI assessment notice first.", 403);
}

/* Runs an AI step and turns an AI outage into a readable 503 instead of a generic error. */
export async function guarded(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AIUnavailable) return bad(e.message, 503);
    throw e;
  }
}

export const daysAgo = (n) => new Date(Date.now() - n * 86400000);
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);
