import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc, User, CandidateProfile } from "@/lib/models";
import { checkDocument } from "@/lib/engine";
import { needConsent, guarded } from "@/lib/assessment";
import { MAX_DOC_CHECKS } from "@/lib/options";
import { tooMany, hit } from "@/lib/rateLimit";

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
  if (doc.status === "Flagged") return bad("This document is with GIC for review.");
  if (doc.aiChecks >= MAX_DOC_CHECKS) return bad("This document has reached its check limit.");
  if (tooMany(`aidoc:${session.id}`, 20)) return bad("Too many checks. Please try again later.", 429);
  hit(`aidoc:${session.id}`);

  return guarded(async () => {
    const [user, profile] = await Promise.all([User.findById(session.id).lean(), CandidateProfile.findOne({ user: session.id }).lean()]);
    const { status, check } = await checkDocument({ doc, user, profile });
    doc.status = status;
    doc.aiCheck = check;
    doc.aiChecks += 1;
    await doc.save();
    return Response.json({ status, check });
  });
});
