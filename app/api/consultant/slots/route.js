import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { ConsultantProfile } from "@/lib/models";

export const GET = route(async () => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const p = await ConsultantProfile.findOne({ user: session.id }).select("slots timeZone").lean();
  const now = new Date();
  const slots = (p?.slots || []).filter((s) => s.start > now).sort((a, b) => a.start - b.start);
  return Response.json({ slots, timeZone: p?.timeZone });
});

const slotTime = { start: z.string().datetime({ offset: true }), minutes: z.union([z.literal(30), z.literal(60)]) };
const overlaps = (slots, when, minutes, except) =>
  slots.some((s) => String(s._id) !== except && when.getTime() < s.start.getTime() + s.minutes * 60000 && when.getTime() + minutes * 60000 > s.start.getTime());

// Add a slot. `start` is an ISO time (the browser converts the consultant's local time to UTC).
export const POST = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const { start, minutes } = z.object(slotTime).parse(await req.json());
  const when = new Date(start);
  if (when < new Date(Date.now() + 3600000)) return bad("Slots must start at least an hour from now.");
  const p = await ConsultantProfile.findOne({ user: session.id });
  if (!p) return bad("Complete your profile first.");
  if (overlaps(p.slots, when, minutes)) return bad("This overlaps another slot.");
  p.slots.push({ start: when, minutes });
  await p.save();
  return Response.json({ ok: true });
});

export const DELETE = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const id = new URL(req.url).searchParams.get("id");
  if (!mongoose.isValidObjectId(id)) return bad("Slot not found.", 404);
  const res = await ConsultantProfile.updateOne({ user: session.id }, { $pull: { slots: { _id: id, booked: false } } });
  if (!res.modifiedCount) return bad("Booked slots can't be removed here. Contact GIC support.");
  return Response.json({ ok: true });
});

// Change an open slot. A booked slot is moved by rescheduling the session, so the member is told.
export const PUT = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const { id, start, minutes } = z.object({ id: z.string(), ...slotTime }).parse(await req.json());
  if (!mongoose.isValidObjectId(id)) return bad("Slot not found.", 404);
  const when = new Date(start);
  if (when < new Date(Date.now() + 3600000)) return bad("Slots must start at least an hour from now.");
  const p = await ConsultantProfile.findOne({ user: session.id }).select("slots").lean();
  if (!p) return bad("Slot not found.", 404);
  if (overlaps(p.slots, when, minutes, id)) return bad("This overlaps another slot.");
  const r = await ConsultantProfile.updateOne({ user: session.id, slots: { $elemMatch: { _id: id, booked: false } } }, { $set: { "slots.$.start": when, "slots.$.minutes": minutes } });
  if (!r.matchedCount) return bad("This slot is booked. Reschedule the session instead.", 409);
  return Response.json({ ok: true });
});
