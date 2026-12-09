import { z } from "zod";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, EnglishAttempt } from "@/lib/models";
import { scoreEnglish } from "@/lib/engine";
import { needConsent, guarded, recompute, addDays } from "@/lib/assessment";
import { ENGLISH_PROMPTS, ENGLISH_COOLDOWN_DAYS, ENGLISH_MIN_WORDS, ENGLISH_MAX_WORDS } from "@/lib/options";

const promptFor = (discipline) => ENGLISH_PROMPTS[discipline] || ENGLISH_PROMPTS.default;
const words = (t) => (t.trim().match(/\S+/g) || []).length;

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const p = await CandidateProfile.findOne({ user: session.id }).select("discipline").lean();
  return Response.json({ prompt: promptFor(p.discipline), min: ENGLISH_MIN_WORDS, max: ENGLISH_MAX_WORDS });
});

/* Scores a writing sample. One attempt per week so the result reflects real ability, not repeated tries. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const { text } = z.object({ text: z.string().max(8000) }).parse(await req.json());
  const noConsent = await needConsent(session.id);
  if (noConsent) return noConsent;

  const n = words(text);
  if (n < ENGLISH_MIN_WORDS) return bad(`Please write at least ${ENGLISH_MIN_WORDS} words (you wrote ${n}).`);
  if (n > ENGLISH_MAX_WORDS) return bad(`Please keep it under ${ENGLISH_MAX_WORDS} words (you wrote ${n}).`);

  const last = await EnglishAttempt.findOne({ user: session.id }).sort({ createdAt: -1 });
  if (last && addDays(last.createdAt, ENGLISH_COOLDOWN_DAYS) > new Date()) return bad(`You can retake the writing task after ${addDays(last.createdAt, ENGLISH_COOLDOWN_DAYS).toDateString()}.`);

  const profile = await CandidateProfile.findOne({ user: session.id });
  const prompt = promptFor(profile.discipline);
  return guarded(async () => {
    const r = await scoreEnglish({ prompt, text, discipline: profile.discipline });
    const attempt = await EnglishAttempt.create({ user: session.id, prompt, text, wordCount: n, scores: r.scores, band: r.band, score: r.score, feedback: r.feedback });
    profile.set("domains", { ...profile.domains, english: { score: r.score, note: `Writing band ${r.band} (indicative)`, updatedAt: new Date() } });
    profile.markModified("domains");
    await profile.save();
    await recompute(session.id);
    return Response.json({ id: String(attempt._id), score: r.score, band: r.band, scores: r.scores, feedback: r.feedback });
  });
});
