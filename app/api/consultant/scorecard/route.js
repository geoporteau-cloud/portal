import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking, Scorecard, ConsultantProfile } from "@/lib/models";
import { DOMAINS, consultantScore } from "@/lib/scoring";
import { recompute, sendSystemMessage, addDays } from "@/lib/assessment";

const EDIT_DAYS = 3; // a consultant can correct a scorecard for 72 hours after submitting it
const score = z.number().min(1, "Scores run from 1 to 5.").max(5, "Scores run from 1 to 5.").refine((n) => Math.round(n * 2) === n * 2, "Use whole or half numbers.");
const schema = z.object({
  bookingId: z.string(),
  scores: z.object(Object.fromEntries(DOMAINS.map((d) => [d.key, score]))),
  strengths: z.string().trim().min(10, "Add a few words on the candidate's strengths.").max(2000),
  gaps: z.string().trim().min(10, "Add a few words on what to improve.").max(2000),
  notes: z.string().trim().max(4000).optional().default(""),
});

/* Consultant submits the scorecard after the session. This produces the consultant score and the verified score. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const d = schema.parse(await req.json());
  if (!mongoose.isValidObjectId(d.bookingId)) return bad("Session not found.", 404);
  const booking = await Booking.findOne({ _id: d.bookingId, consultant: session.id, status: { $in: ["Confirmed", "Completed"] } });
  if (!booking) return bad("Session not found.", 404);
  if (new Date(booking.start) > new Date()) return bad("You can submit the scorecard once the session has started.");

  const existing = await Scorecard.findOne({ booking: booking._id });
  if (existing && addDays(existing.submittedAt, EDIT_DAYS) < new Date()) return bad("This scorecard is locked. Contact GIC to change it.");

  const total = consultantScore(d.scores);
  const doc = existing || new Scorecard({ booking: booking._id, candidate: booking.candidate, consultant: session.id });
  Object.assign(doc, { scores: d.scores, total, strengths: d.strengths, gaps: d.gaps, notes: d.notes });
  if (!existing) doc.submittedAt = new Date();
  await doc.save();

  if (booking.status !== "Completed") {
    booking.status = "Completed";
    await booking.save();
    await ConsultantProfile.updateOne({ user: session.id }, { $inc: { sessions: 1 } });
  }
  const scores = await recompute(booking.candidate);
  await sendSystemMessage(
    booking.candidate,
    scores.verified != null
      ? `Your consultant has submitted your scorecard. Your verified score is ${scores.verified} / 100 (${scores.band} band). Open the Assessment page to see the breakdown, then generate your development plan.`
      : `Your consultant has submitted your scorecard (${total} / 100). Your verified score is released once your AI assessment is complete: finish the technical test, English writing and profile review.`
  );
  return Response.json({ ok: true, total, verified: scores.verified });
});
