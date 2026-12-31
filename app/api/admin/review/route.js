import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc, VERIFY_STATUS } from "@/lib/models";
import { recompute } from "@/lib/assessment";
import { audit, PENDING_ENTRY } from "@/lib/admin";
import { notify } from "@/lib/notify";
import { DOC_OPEN } from "@/lib/status";

const WAITING_ENTRY = { "academics.status": "Query raised" };
const LIMIT = 100; // members per tab; the rest move up as items are decided

/* Review queue, one tab at a time: documents | academics | waiting (for the member) | integrity. */
export const GET = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const tab = new URL(req.url).searchParams.get("tab") || "documents";

  const docFilter = { documents: { status: { $in: DOC_OPEN } }, waiting: { status: { $in: ["Query raised", "Rejected"] } } }[tab];
  const docs = docFilter ? await Doc.find(docFilter).select("-storageKey -versions.storageKey").sort({ submittedAt: 1, createdAt: 1 }).lean() : [];
  const docUsers = [...new Set(docs.map((d) => String(d.user)))];
  const filter = {
    documents: { user: { $in: docUsers } },
    academics: PENDING_ENTRY,
    waiting: { $or: [{ user: { $in: docUsers } }, WAITING_ENTRY] },
    integrity: { integrity: { $ne: "Clear" } },
  }[tab];
  if (!filter) return bad("Unknown tab.");

  const [profiles, documents, academics, waitingDocs, waitingEntries, integrity] = await Promise.all([
    CandidateProfile.find(filter).select("user integrity academics discipline").limit(LIMIT).lean(),
    Doc.countDocuments({ status: { $in: DOC_OPEN } }),
    CandidateProfile.countDocuments(PENDING_ENTRY),
    Doc.countDocuments({ status: { $in: ["Query raised", "Rejected"] } }),
    CandidateProfile.countDocuments(WAITING_ENTRY),
    CandidateProfile.countDocuments({ integrity: { $ne: "Clear" } }),
  ]);
  const users = await User.find({ _id: { $in: profiles.map((p) => p.user) } }).select("name memberId").lean();
  const um = Object.fromEntries(users.map((u) => [String(u._id), u]));
  const showEntry = { academics: (a) => a.result && a.status === "Pending", waiting: (a) => a.status === "Query raised" }[tab];
  return Response.json({
    counts: { documents, academics, waiting: waitingDocs + waitingEntries, integrity },
    items: profiles.filter((p) => um[String(p.user)]).map((p) => ({
      profileId: String(p._id), userId: String(p.user), name: um[String(p.user)].name, memberId: um[String(p.user)].memberId, integrity: p.integrity,
      docs: docs.filter((d) => String(d.user) === String(p.user)).map((d) => ({ ...d, id: String(d._id) })),
      academics: showEntry ? (p.academics || []).filter(showEntry).map((a) => ({ ...a, id: String(a._id) })) : [],
    })),
  });
});

const note = z.string().trim().max(1000).optional().default("");
const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("academic"), profileId: z.string(), academicId: z.string(), status: z.enum(VERIFY_STATUS), note }),
  z.object({ kind: z.literal("integrity"), profileId: z.string(), integrity: z.enum(["Clear", "Hold", "Flagged"]), note }),
  // `version` is the version the admin was looking at, so a decision never lands on a file they have not seen.
  z.object({ kind: z.literal("document"), docId: z.string(), version: z.number().int(), status: z.enum(["Verified", "Query raised", "Rejected"]), note }),
]);

/* Only GIC decides. A query or a rejection needs a reason, which the member sees. */
export const PATCH = route(async (req) => {
  const { session, error } = await requireRole("admin");
  if (error) return error;
  const d = schema.parse(await req.json());
  if (["Query raised", "Rejected"].includes(d.status) && d.note.length < 5) return bad("Write the reason. The member will see it.");
  const now = new Date();
  const entry = { at: now, by: session.name, role: "admin", action: d.status, note: d.note };
  const tell = (user, what, link) =>
    notify(user, {
      type: "document", link, email: true,
      title: `${what}: ${{ Verified: "verified", "Query raised": "GIC has a question", Rejected: "not accepted" }[d.status]}`,
      body: d.note || "GIC has checked and verified this.",
    });

  if (d.kind === "document") {
    if (!mongoose.isValidObjectId(d.docId)) return bad("Not found.", 404);
    const doc = await Doc.findOneAndUpdate(
      { _id: d.docId, status: { $ne: d.status }, ...(d.version ? { versions: { $size: d.version } } : { "versions.0": { $exists: false } }) },
      { $set: { status: d.status, reviewNote: d.note, reviewedBy: session.name, reviewedAt: now }, $push: { history: entry } }
    );
    if (!doc) return bad("This document has changed since you opened it. Reload and look again.", 409);
    const u = await User.findById(doc.user).select("memberId").lean();
    await audit(session, "document.review", u?.memberId, `${doc.label}: ${d.status}${d.note ? " · " + d.note : ""}`);
    await tell(doc.user, doc.label, "/candidate/profile");
    return Response.json({ ok: true });
  }

  if (!mongoose.isValidObjectId(d.profileId)) return bad("Not found.", 404);
  const profile = await CandidateProfile.findById(d.profileId);
  if (!profile) return bad("Not found.", 404);
  const u = await User.findById(profile.user).select("memberId").lean();
  if (d.kind === "academic") {
    const a = profile.academics.id(d.academicId);
    if (!a) return bad("Not found.", 404);
    Object.assign(a, { status: d.status, note: d.note, reviewedBy: session.name, reviewedAt: now });
    a.history.push(entry);
    await profile.save();
    await audit(session, "academic.review", u?.memberId, `${a.stage}: ${d.status}${d.note ? " · " + d.note : ""}`);
    if (d.status !== "Pending") await tell(profile.user, a.stage || "Academic entry", "/candidate/profile");
  } else {
    const from = profile.integrity;
    profile.integrity = d.integrity;
    await profile.save();
    await audit(session, "member.integrity", u?.memberId, `${from} to ${d.integrity}${d.note ? " · " + d.note : ""}`);
  }
  await recompute(profile.user);
  return Response.json({ ok: true });
});
