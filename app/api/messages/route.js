import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Message, Booking, User } from "@/lib/models";

export const GET = route(async () => {
  const { session, error } = await requireRole();
  if (error) return error;
  const msgs = await Message.find({ $or: [{ to: session.id }, { from: session.id }] })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("from", "name")
    .populate("to", "name")
    .lean();
  await Message.updateMany({ to: session.id, read: false }, { read: true });
  return Response.json({
    me: session.id,
    messages: msgs.map((m) => ({
      id: String(m._id),
      body: m.body,
      createdAt: m.createdAt,
      read: m.read,
      mine: m.from && String(m.from._id) === session.id,
      fromName: m.fromLabel || m.from?.name || "GIC",
      fromId: m.from ? String(m.from._id) : null,
      toName: m.to?.name,
    })),
  });
});

/* People can message only those they have a booking with, or GIC admins. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const { to, body } = z.object({ to: z.string(), body: z.string().trim().min(1, "Write a message.").max(4000) }).parse(await req.json());
  if (!mongoose.isValidObjectId(to)) return bad("Recipient not found.", 404);
  const target = await User.findById(to).select("role");
  if (!target) return bad("Recipient not found.", 404);
  const allowed =
    session.role === "admin" ||
    target.role === "admin" ||
    (await Booking.exists({ $or: [{ candidate: session.id, consultant: to }, { candidate: to, consultant: session.id }] }));
  if (!allowed) return bad("You can message a consultant once you have a booking with them.", 403);
  await Message.create({ from: session.id, to, body });
  return Response.json({ ok: true });
});
