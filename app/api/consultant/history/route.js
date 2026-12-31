import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking, Scorecard } from "@/lib/models";

/* Completed sessions with the scorecard, the member's feedback and the payment to the consultant. */
export const GET = route(async () => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const list = await Booking.find({ consultant: session.id, status: "Completed" }).sort({ start: -1 }).populate("candidate", "name memberId").lean();
  const cards = await Scorecard.find({ booking: { $in: list.map((b) => b._id) } }).lean();
  const by = Object.fromEntries(cards.map((c) => [String(c.booking), c]));
  const sessions = list.map((b) => {
    const c = by[String(b._id)];
    return {
      id: String(b._id), start: b.start, minutes: b.minutes, fee: b.feeUSD, name: b.candidate?.name, memberId: b.candidate?.memberId,
      total: c?.total ?? null, strengths: c?.strengths, gaps: c?.gaps, recommendations: c?.recommendations, submittedAt: c?.submittedAt,
      feedback: b.feedback?.rating ? b.feedback : null,
      payout: b.payout?.status || "Pending", paidAt: b.payout?.at, payoutRef: b.payout?.ref,
    };
  });
  const sum = (s) => sessions.filter((x) => x.payout === s).reduce((n, x) => n + (x.fee || 0), 0);
  return Response.json({ sessions, totals: { paid: sum("Paid"), pending: sum("Pending") } });
});
