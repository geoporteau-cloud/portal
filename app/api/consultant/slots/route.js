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

// Add a slot. `start` is an ISO time (the browser converts the consultant's local time to UTC).
export const POST = route(async (req) => {
  const { session, error } = await requireRole("consultant");
  if (error) return error;
  const { start, minutes } = z.object({ start: z.string().datetime({ offset: true }), minutes: z.union([z.literal(30), z.literal(60)]) }).parse(await req.json());
  const when = new Date(start);
  if (when < new Date(Date.now() + 3600000)) return bad("Slots must start at least an hour from now.");
  const p = await ConsultantProfile.findOne({ user: session.id });
  if (!p) return bad("Complete your profile first.");
  const end = when.getTime() + minutes * 60000;
  const clash = p.slots.some((s) => when.getTime() < s.start.getTime() + s.minutes * 60000 && end > s.start.getTime());
  if (clash) return bad("This overlaps another slot.");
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
