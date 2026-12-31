import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Booking, ConsultantProfile } from "@/lib/models";
import { cancelBooking, moveBooking } from "@/lib/bookings";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/admin";
import { webLink } from "@/lib/links";

/* The member, the consultant and GIC admins can open a session. Nobody else can. */
async function find(id, s) {
  if (!mongoose.isValidObjectId(id)) return null;
  const mine = { candidate: { candidate: s.id }, consultant: { consultant: s.id }, admin: {} }[s.role];
  return mine && Booking.findOne({ _id: id, ...mine });
}

/* Open slots this session could move to: same consultant, same length. */
export const GET = route(async (_req, { params }) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const b = await find((await params).id, session);
  if (!b) return bad("Session not found.", 404);
  const p = await ConsultantProfile.findOne({ user: b.consultant }).select("slots").lean();
  const slots = (p?.slots || []).filter((s) => !s.booked && s.minutes === b.minutes && s.start > new Date()).sort((x, y) => x.start - y.start).slice(0, 30);
  return Response.json({ slots: slots.map((s) => ({ id: String(s._id), start: s.start })) });
});

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel"), reason: z.string().trim().max(300).optional().default("") }),
  z.object({ action: z.literal("move"), slotId: z.string() }),
  z.object({ action: z.literal("link"), meetingUrl: webLink("meeting link") }),
  z.object({ action: z.literal("feedback"), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional().default("") }),
]);

export const PATCH = route(async (req, { params }) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const b = await find((await params).id, session);
  if (!b) return bad("Session not found.", 404);
  const d = schema.parse(await req.json());
  const log = (action, detail) => session.role === "admin" && audit(session, action, String(b._id), detail);

  if (d.action === "cancel") {
    if (session.role !== "candidate" && d.reason.length < 3) return bad("Write a short reason. The member will see it.");
    if (!(await cancelBooking(b, session, d.reason))) return bad("Only an upcoming session can be cancelled.");
    await log("session.cancel", d.reason);
    return Response.json({ ok: true });
  }
  if (d.action === "move") {
    if (!mongoose.isValidObjectId(d.slotId)) return bad("Slot not found.", 404);
    const r = await moveBooking(b, session, d.slotId);
    if (r.error) return bad(r.error, 409);
    await log("session.move", r.booking.start.toISOString());
    return Response.json({ ok: true });
  }
  if (d.action === "link") {
    if (session.role === "candidate") return bad("Not allowed.", 403);
    if (b.status !== "Confirmed") return bad("This session is not active.");
    if ((b.meetingUrl || "") !== d.meetingUrl) {
      b.meetingUrl = d.meetingUrl;
      b.history.push({ by: session.name, role: session.role, action: d.meetingUrl ? "Meeting link set" : "Meeting link removed" });
      await b.save();
      if (d.meetingUrl) await notify(b.candidate, { type: "booking", title: "Meeting link added", body: `Join your session here: ${d.meetingUrl}`, link: "/candidate/sessions", email: true });
      await log("session.link", d.meetingUrl);
    }
    return Response.json({ ok: true });
  }
  // feedback
  if (session.role !== "candidate") return bad("Only the member can leave feedback.", 403);
  if (b.status !== "Completed") return bad("You can leave feedback once the session is completed.");
  b.feedback = { rating: d.rating, comment: d.comment, at: new Date() };
  await b.save();
  const [avg] = await Booking.aggregate([{ $match: { consultant: b.consultant, "feedback.rating": { $gte: 1 } } }, { $group: { _id: null, n: { $avg: "$feedback.rating" } } }]);
  await ConsultantProfile.updateOne({ user: b.consultant }, { $set: { rating: Math.round(avg.n * 10) / 10 } });
  await notify(b.consultant, { type: "booking", title: "New session feedback", body: `${session.name} rated the session ${d.rating} of 5.`, link: "/consultant/history" });
  return Response.json({ ok: true });
});
