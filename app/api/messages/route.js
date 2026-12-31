import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Message, Booking, User } from "@/lib/models";
import { groupChats } from "@/lib/chat";
import { saveFile, contentMatches, ALLOWED, MAX_BYTES } from "@/lib/storage";
import { TOO_BIG } from "@/lib/limits";
import { tooMany, hit } from "@/lib/rateLimit";
import { notify } from "@/lib/notify";

/* People can message only those they have a booking with, or GIC admins. */
async function canMessage(session, target) {
  const to = target._id;
  return (
    session.role === "admin" ||
    target.role === "admin" ||
    !!(await Booking.exists({ $or: [{ candidate: session.id, consultant: to }, { candidate: to, consultant: session.id }] }))
  );
}

/*
 * All of the user's chats. `?with=<chat key>` is the chat open on screen: only that one is marked
 * as read, and if it has no messages yet its contact's name is returned so it can be started.
 */
export const GET = route(async (req) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const open = new URL(req.url).searchParams.get("with");

  if (open?.startsWith("sys:")) {
    const label = open.slice(4);
    await Message.updateMany({ to: session.id, from: null, fromLabel: label === "GIC" ? null : label, read: false }, { read: true });
  } else if (open && mongoose.isValidObjectId(open)) {
    await Message.updateMany({ to: session.id, from: open, read: false }, { read: true });
  }

  const msgs = await Message.find({ $or: [{ to: session.id }, { from: session.id }] })
    .sort({ createdAt: -1 })
    .limit(500)
    .populate("from", "name")
    .populate("to", "name")
    .lean();
  const chats = groupChats(msgs, session.id);

  if (open && mongoose.isValidObjectId(open) && !chats.some((c) => c.key === open)) {
    const target = await User.findById(open).select("name role");
    if (target && (await canMessage(session, target))) chats.unshift({ key: open, name: target.name, system: false, unread: 0, messages: [] });
  }
  return Response.json({ chats });
});

/* Send a message: form fields `to`, `body` and an optional `file`. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const form = await req.formData();
  const { to, body } = z.object({ to: z.string(), body: z.string().trim().max(4000) }).parse({ to: form.get("to"), body: form.get("body") || "" });
  const file = form.get("file");
  const hasFile = file && typeof file !== "string" && file.size > 0;
  if (!body && !hasFile) return bad("Write a message.");
  if (!mongoose.isValidObjectId(to)) return bad("Recipient not found.", 404);
  const target = await User.findById(to).select("role");
  if (!target) return bad("Recipient not found.", 404);
  if (!(await canMessage(session, target))) return bad("You can message a consultant once you have a booking with them.", 403);

  let attachment;
  if (hasFile) {
    if (!ALLOWED[file.type] || !(await contentMatches(file))) return bad("Only valid PDF, DOCX, JPG or PNG files can be attached.");
    if (file.size > MAX_BYTES) return bad(TOO_BIG);
    if (tooMany(`attach:${session.id}`, 20)) return bad("Too many attachments. Please wait a few minutes.", 429);
    hit(`attach:${session.id}`);
    attachment = { fileName: file.name.slice(0, 200), mimeType: file.type, size: file.size, storageKey: await saveFile(session.id, file) };
  }
  // One alert per conversation until it is read, so a quick exchange does not send an email for every line.
  const waiting = await Message.exists({ from: session.id, to, read: false });
  await Message.create({ from: session.id, to, body, attachment });
  if (!waiting) await notify(to, { type: "message", title: `New message from ${session.name}`, body: body.slice(0, 140) || "Sent you a file.", link: `/${target.role}/messages?to=${session.id}`, email: true });
  return Response.json({ ok: true });
});
