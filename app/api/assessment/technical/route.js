import { z } from "zod";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile, TechnicalTest } from "@/lib/models";
import { generateQuestion, nextDifficulty, abilityFrom } from "@/lib/engine";
import { needConsent, guarded, recompute, addDays } from "@/lib/assessment";
import { TEST_QUESTIONS, TEST_COOLDOWN_DAYS } from "@/lib/options";

/* The browser only ever sees the question and options, never the answer key. */
const publicItem = (t) => {
  const i = t.items.find((x) => x.answeredIndex == null);
  if (!i) return null;
  return { number: t.items.indexOf(i) + 1, total: TEST_QUESTIONS, topic: i.topic, question: i.question, options: i.options };
};

async function addQuestion(test, profile) {
  const last = test.items[test.items.length - 1];
  const difficulty = last ? nextDifficulty(last) : 3;
  const q = await generateQuestion({ discipline: test.discipline, difficulty, targetCountry: profile.targetCountry, asked: test.items.map((i) => i.topic) });
  test.items.push(q);
}

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const t = await TechnicalTest.findOne({ user: session.id, status: "active" });
  return Response.json({ active: !!t, question: t ? publicItem(t) : null });
});

/*
 * POST { action: "start" }              starts a test (10 adaptive questions)
 * POST { action: "answer", index: 0-3 } answers the current question and returns the next one, or the result
 */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const body = z.discriminatedUnion("action", [z.object({ action: z.literal("start") }), z.object({ action: z.literal("answer"), index: z.number().int().min(0).max(3) })]).parse(await req.json());
  const noConsent = await needConsent(session.id);
  if (noConsent) return noConsent;
  const profile = await CandidateProfile.findOne({ user: session.id });

  if (body.action === "start") {
    if (!profile.discipline) return bad("Choose your discipline in your profile first.");
    const active = await TechnicalTest.findOne({ user: session.id, status: "active" });
    if (active) {
      const waiting = publicItem(active);
      if (waiting) return Response.json({ question: waiting });
      // The last answer was saved but the next question could not be created (AI outage). Carry on from there.
      return guarded(async () => {
        await addQuestion(active, profile);
        await active.save();
        return Response.json({ question: publicItem(active) });
      });
    }
    const done = await TechnicalTest.findOne({ user: session.id, status: "completed" }).sort({ completedAt: -1 });
    if (done && addDays(done.completedAt, TEST_COOLDOWN_DAYS) > new Date()) return bad(`You can retake the test after ${addDays(done.completedAt, TEST_COOLDOWN_DAYS).toDateString()}.`);
    return guarded(async () => {
      const test = new TechnicalTest({ user: session.id, discipline: profile.discipline, items: [] });
      await addQuestion(test, profile);
      await test.save();
      return Response.json({ question: publicItem(test) });
    });
  }

  const test = await TechnicalTest.findOne({ user: session.id, status: "active" });
  if (!test) return bad("No test in progress.", 404);
  const cur = test.items.find((x) => x.answeredIndex == null);
  if (!cur) return bad("No question is waiting for an answer.");

  // Claim the question atomically so a double click can't answer it twice.
  const claimed = await TechnicalTest.updateOne(
    { _id: test._id, items: { $elemMatch: { _id: cur._id, answeredIndex: null } } },
    { $set: { "items.$.answeredIndex": body.index, "items.$.correct": body.index === cur.correctIndex, "items.$.answeredAt": new Date() } }
  );
  if (!claimed.modifiedCount) return bad("That question was already answered.", 409);
  const fresh = await TechnicalTest.findById(test._id);
  const feedback = { correct: body.index === cur.correctIndex, explanation: cur.explanation };

  if (fresh.items.length >= TEST_QUESTIONS) {
    fresh.status = "completed";
    fresh.completedAt = new Date();
    fresh.ability = abilityFrom(fresh.items);
    fresh.score = fresh.ability;
    await fresh.save();
    profile.set("domains", { ...profile.domains, technical: { score: fresh.score, note: `${fresh.items.filter((i) => i.correct).length} of ${fresh.items.length} correct, adaptive difficulty`, updatedAt: new Date() } });
    profile.markModified("domains");
    await profile.save();
    await recompute(session.id);
    return Response.json({ feedback, done: true, score: fresh.score, correct: fresh.items.filter((i) => i.correct).length, total: fresh.items.length });
  }

  return guarded(async () => {
    await addQuestion(fresh, profile);
    await fresh.save();
    return Response.json({ feedback, done: false, question: publicItem(fresh) });
  });
});
