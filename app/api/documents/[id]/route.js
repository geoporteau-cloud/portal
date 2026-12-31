import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc, Booking } from "@/lib/models";
import { readFile, deleteFile, saveFile, contentMatches, ALLOWED, MAX_BYTES } from "@/lib/storage";
import { TOO_BIG } from "@/lib/limits";
import { notifyAdmins } from "@/lib/notify";

async function findOwned(id, session) {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await Doc.findById(id);
  if (!doc) return null;
  // The owner and GIC admins can open a document. A consultant can open the documents of a candidate they are booked with.
  if (String(doc.user) === session.id || session.role === "admin") return doc;
  if (session.role === "consultant" && (await Booking.exists({ consultant: session.id, candidate: doc.user, status: { $in: ["Confirmed", "Completed"] } }))) return doc;
  return null;
}

const MAX_VERSIONS = 10;

/* Opens the file. ?v=0 opens an earlier version (the owner and admins only). */
export const GET = route(async (req, { params }) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const doc = await findOwned((await params).id, session);
  if (!doc) return bad("Document not found.", 404);
  const v = new URL(req.url).searchParams.get("v");
  const file = v === null ? doc : session.role === "consultant" ? null : doc.versions[Number(v)];
  if (!file) return bad("Document not found.", 404);
  const data = await readFile(file.storageKey);
  return new Response(data, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.fileName || "document")}"`,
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
  // Once anyone has looked at a document it stays on record. The member can still replace it when GIC asks.
  if (doc.status !== "Uploaded" || doc.reviewedAt || doc.versions.length || doc.aiChecks) return bad("This document has already been checked and can't be deleted. Contact GIC support.");
  await deleteFile(doc.storageKey);
  await doc.deleteOne();
  return Response.json({ ok: true });
});

/*
 * The member responds to GIC. A form with `file` replaces the document (the old file is kept as a version);
 * a form with only `reply` answers a query. Either way it goes back into the review queue.
 */
export const POST = route(async (req, { params }) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const doc = await findOwned((await params).id, session);
  if (!doc) return bad("Document not found.", 404);
  if (!["Query raised", "Rejected"].includes(doc.status)) return bad("GIC has not asked for a change to this document.");
  const form = await req.formData();
  const file = form.get("file");
  const reply = String(form.get("reply") || "").trim().slice(0, 1000);
  const hasFile = file && typeof file !== "string" && file.size > 0;
  if (!hasFile && doc.status === "Rejected") return bad("Choose a new file. A rejected document must be replaced.");
  if (!hasFile && reply.length < 2) return bad("Write an answer or choose a new file.");

  const now = new Date();
  const change = { $set: { status: "Uploaded" }, $push: { history: { at: now, by: session.name, role: "candidate", action: hasFile ? "Resubmitted" : "Answered the query", note: reply } } };
  if (hasFile) {
    if (!ALLOWED[file.type] || !(await contentMatches(file))) return bad("Only valid PDF, DOCX, JPG or PNG files are accepted.");
    if (file.size > MAX_BYTES) return bad(TOO_BIG);
    if (doc.versions.length >= MAX_VERSIONS) return bad("This document was replaced too many times. Contact GIC support.");
    const storageKey = await saveFile(session.id, file);
    Object.assign(change.$set, { fileName: file.name.slice(0, 200), mimeType: file.type, size: file.size, storageKey, submittedAt: now, aiCheck: null, aiChecks: 0 });
    change.$push.versions = { fileName: doc.fileName, mimeType: doc.mimeType, size: doc.size, storageKey: doc.storageKey, submittedAt: doc.submittedAt || doc.createdAt };
  }
  const r = await Doc.updateOne({ _id: doc._id, status: doc.status, storageKey: doc.storageKey }, change);
  if (!r.matchedCount) {
    if (hasFile) await deleteFile(change.$set.storageKey);
    return bad("This document was just updated. Reload the page and try again.", 409);
  }
  await notifyAdmins({ type: "document", title: hasFile ? "Document resubmitted" : "A member answered a query", body: `${session.name}: ${doc.label}`, link: "/admin/review" });
  return Response.json({ ok: true });
});
