import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking } from "@/lib/models";
import { BOOKING_VIEWS as VIEWS } from "@/lib/admin";

export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const view = new URL(req.url).searchParams.get("view");
  const key = Object.hasOwn(VIEWS, view || "") ? view : "upcoming";
  const [list, ...counts] = await Promise.all([
    Booking.find(VIEWS[key]()).sort({ start: key === "upcoming" ? 1 : -1 }).limit(300).populate("candidate", "name memberId").populate("consultant", "name").lean(),
    ...Object.values(VIEWS).map((f) => Booking.countDocuments(f())),
  ]);
  return Response.json({
    counts: Object.fromEntries(Object.keys(VIEWS).map((k, i) => [k, counts[i]])),
    sessions: list.map((b) => ({
      id: String(b._id), start: b.start, minutes: b.minutes, fee: b.feeUSD, status: b.status, meetingUrl: b.meetingUrl || "",
      candidate: { id: String(b.candidate?._id), name: b.candidate?.name, memberId: b.candidate?.memberId }, consultant: b.consultant?.name,
      payment: b.payment?.status || "Due", payout: b.payout?.status || "Pending", feedback: b.feedback?.rating ? b.feedback : null,
      cancelledBy: b.cancelledBy, cancelReason: b.cancelReason, history: b.history || [],
    })),
  });
});
