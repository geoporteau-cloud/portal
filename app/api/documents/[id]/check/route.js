import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc, User, CandidateProfile } from "@/lib/models";
import { checkDocument } from "@/lib/engine";
import { needConsent, guarded } from "@/lib/assessment";
import { MAX_DOC_CHECKS } from "@/lib/options";
import { tooMany, hit } from "@/lib/rateLimit";
import { notifyAdmins } from "@/lib/notify";

/* Runs the AI document check on one of the candidate's own documents. */
export const POST = route(async (_req, { params }) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const id = (await params).id;
  if (!mongoose.isValidObjectId(id)) return bad("Document not found.", 404);
  const doc = await Doc.findOne({ _id: id, user: session.id });
  if (!doc) return bad("Document not found.", 404);
  const noConsent = await needConsent(session.id);
  if (noConsent) return noConsent;
  if (!["Uploaded", "Parsed", "Verified"].includes(doc.status)) return bad("This document is with GIC, or needs a new upload from you, before it can be checked.");
  if (doc.aiChecks >= MAX_DOC_CHECKS) return bad("This document has reached its check limit.");
  if (tooMany(`aidoc:${session.id}`, 20)) return bad("Too many checks. Please try again later.", 429);
  hit(`aidoc:${session.id}`);

  return guarded(async () => {
    const [user, profile] = await Promise.all([User.findById(session.id).lean(), CandidateProfile.findOne({ user: session.id }).lean()]);
    const { status, check } = await checkDocument({ doc, user, profile });
    // Saved only if the file and its status are still the ones that were checked. A decision by a person is never overwritten.
    const next = doc.status === "Verified" ? "Verified" : status;
    const r = await Doc.updateOne(
      { _id: doc._id, status: doc.status, storageKey: doc.storageKey },
      { $set: { status: next, aiCheck: check }, $inc: { aiChecks: 1 }, $push: { history: { by: "AI engine", role: "ai", action: next === "Flagged" ? "Raised points for review" : "Checked" } } }
    );
    if (!r.matchedCount) return bad("This document changed while it was being checked. Please try again.", 409);
    if (next === "Flagged") await notifyAdmins({ type: "document", title: "A document needs a closer look", body: `${user.name} (${user.memberId}): ${doc.label}`, link: "/admin/review" });
    return Response.json({ status: next, check });
  });
});
