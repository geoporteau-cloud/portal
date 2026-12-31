import { z } from "zod";
import mongoose from "mongoose";
import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Notification } from "@/lib/models";

/* The signed-in person's own notifications, newest first. */
export const GET = route(async () => {
  const { session, error } = await requireRole();
  if (error) return error;
  const list = await Notification.find({ user: session.id }).sort({ createdAt: -1 }).limit(100).lean();
  return Response.json({ notifications: list.map((n) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, link: n.link, read: n.read, at: n.createdAt })) });
});

/* Marks one ({ id }) or all ({}) as read. */
export const PATCH = route(async (req) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const { id } = z.object({ id: z.string().refine((v) => mongoose.isValidObjectId(v)).optional() }).parse(await req.json());
  await Notification.updateMany({ user: session.id, read: false, ...(id ? { _id: id } : {}) }, { read: true });
  return Response.json({ ok: true });
});
