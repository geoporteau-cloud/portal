import { z } from "zod";
import mongoose from "mongoose";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc, VERIFY_STATUS } from "@/lib/models";
import { recompute } from "@/lib/assessment";

/* Review queue: members with documents the AI flagged, or academic entries still waiting for GIC to verify. */
export const GET = route(async () => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const flagged = await Doc.find({ status: "Flagged" }).select("user label fileName aiCheck").lean();
  const profiles = await CandidateProfile.find({
    $or: [{ user: { $in: [...new Set(flagged.map((d) => String(d.user)))] } }, { "academics.status": { $in: ["Pending", "Query raised"] }, "academics.result": { $nin: ["", null] } }, { integrity: { $ne: "Clear" } }],
  }).limit(100).lean();
  const users = await User.find({ _id: { $in: profiles.map((p) => p.user) } }).select("name memberId email").lean();
  const um = Object.fromEntries(users.map((u) => [String(u._id), u]));
  return Response.json({
    items: profiles.map((p) => ({
      profileId: String(p._id),
      member: um[String(p.user)] ? { name: um[String(p.user)].name, memberId: um[String(p.user)].memberId } : null,
      integrity: p.integrity,
      academics: (p.academics || []).map((a) => ({ id: String(a._id), stage: a.stage, institution: a.institution, result: a.result, status: a.status })),
      docs: flagged.filter((d) => String(d.user) === String(p.user)).map((d) => ({ id: String(d._id), label: d.label, fileName: d.fileName, summary: d.aiCheck?.summary, flags: d.aiCheck?.flags || [], nameMatch: d.aiCheck?.nameMatch })),
    })).filter((i) => i.member),
  });
});

const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("academic"), profileId: z.string(), academicId: z.string(), status: z.enum(VERIFY_STATUS) }),
  z.object({ kind: z.literal("integrity"), profileId: z.string(), integrity: z.enum(["Clear", "Hold", "Flagged"]) }),
  z.object({ kind: z.literal("document"), docId: z.string(), status: z.enum(["Parsed", "Rejected"]) }),
]);

/* Only GIC sets verification status, integrity, and the outcome of a flagged document. */
export const PATCH = route(async (req) => {
  const { error } = await requireRole("admin");
  if (error) return error;
  const d = schema.parse(await req.json());
  if (d.kind === "document") {
    if (!mongoose.isValidObjectId(d.docId)) return bad("Not found.", 404);
    const r = await Doc.updateOne({ _id: d.docId, status: "Flagged" }, { $set: { status: d.status } });
    return r.matchedCount ? Response.json({ ok: true }) : bad("Not found.", 404);
  }
  if (!mongoose.isValidObjectId(d.profileId)) return bad("Not found.", 404);
  const profile = await CandidateProfile.findById(d.profileId);
  if (!profile) return bad("Not found.", 404);
  if (d.kind === "academic") {
    const a = profile.academics.id(d.academicId);
    if (!a) return bad("Not found.", 404);
    a.status = d.status;
  } else {
    profile.integrity = d.integrity;
  }
  await profile.save();
  await recompute(profile.user);
  return Response.json({ ok: true });
});
