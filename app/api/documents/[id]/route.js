import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc } from "@/lib/models";
import { readFile, deleteFile } from "@/lib/storage";

async function findOwned(id, session) {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await Doc.findById(id);
  if (!doc) return null;
  // The owner and GIC admins can open a document. Consultants get access through the prep pack in Phase 2.
  if (String(doc.user) !== session.id && session.role !== "admin") return null;
  return doc;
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
  if (doc.status === "Parsed") return bad("This document has already been checked and can't be deleted. Contact GIC support.");
  await deleteFile(doc.storageKey);
  await doc.deleteOne();
  return Response.json({ ok: true });
});
