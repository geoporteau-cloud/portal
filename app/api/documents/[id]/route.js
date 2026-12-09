import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc, Booking } from "@/lib/models";
import { readFile, deleteFile } from "@/lib/storage";

async function findOwned(id, session) {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await Doc.findById(id);
  if (!doc) return null;
  // The owner and GIC admins can open a document. A consultant can open the documents of a candidate they are booked with.
  if (String(doc.user) === session.id || session.role === "admin") return doc;
  if (session.role === "consultant" && (await Booking.exists({ consultant: session.id, candidate: doc.user, status: { $in: ["Confirmed", "Completed"] } }))) return doc;
  return null;
}

export const GET = route(async (_req, { params }) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const doc = await findOwned((await params).id, session);
  if (!doc) return bad("Document not found.", 404);
  const data = await readFile(doc.storageKey);
  return new Response(data, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(doc.fileName || "document")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

export const DELETE = route(async (_req, { params }) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const doc = await findOwned((await params).id, session);
  if (!doc) return bad("Document not found.", 404);
  if (["Parsed", "Flagged"].includes(doc.status)) return bad("This document has already been checked and can't be deleted. Contact GIC support.");
  await deleteFile(doc.storageKey);
  await doc.deleteOne();
  return Response.json({ ok: true });
});
