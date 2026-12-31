import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Message } from "@/lib/models";
import { readFile } from "@/lib/storage";

/* A message's attachment, for its sender and its recipient only. */
export const GET = route(async (_req, { params }) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const id = (await params).id;
  const m = mongoose.isValidObjectId(id) && (await Message.findOne({ _id: id, $or: [{ from: session.id }, { to: session.id }] }).lean());
  if (!m || !m.attachment?.storageKey) return bad("File not found.", 404);
  return new Response(await readFile(m.attachment.storageKey), {
    headers: {
      "Content-Type": m.attachment.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(m.attachment.fileName || "file")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
