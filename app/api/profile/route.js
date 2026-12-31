import { z } from "zod";
import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc } from "@/lib/models";
import { profileItems, percent } from "@/lib/profile";
import { webLink } from "@/lib/links";
import { validZone } from "@/lib/time";
import { notifyAdmins } from "@/lib/notify";

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const user = await User.findById(session.id).select("name email memberId").lean();
  // adminNote is GIC's private note and must never reach the candidate.
  const profile = await CandidateProfile.findOne({ user: session.id }).select("-adminNote").lean();
  const docs = await Doc.find({ user: session.id }).select("label status").lean();
  const items = profileItems(user, profile, docs);
  return Response.json({ user, profile, items, completeness: percent(items) });
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  phone: z.string().trim().max(30).optional().default(""),
  discipline: z.string().trim().max(60),
  targetCountry: z.string().trim().max(60),
  university: z.string().trim().max(120).optional().default(""),
  graduationYear: z.union([z.null(), z.coerce.number().int().min(1970, "Check the graduation year.").max(2100)]).optional(),
  experience: z.string().trim().max(40),
  linkedin: webLink("LinkedIn address").optional().default(""),
  timeZone: z.string().refine(validZone, "Unknown time zone.").optional(),
  academics: z
    .array(z.object({ _id: z.string().optional(), stage: z.string().max(80), institution: z.string().max(120), result: z.string().max(80) }))
    .max(12),
});

export const PUT = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const d = schema.parse(await req.json());
  await User.updateOne({ _id: session.id }, { name: d.name });

  const profile = await CandidateProfile.findOne({ user: session.id });
  // Candidates can edit what they entered, but never the verification status: only GIC sets that.
  const prev = new Map((profile.academics || []).map((a) => [String(a._id), a]));
  profile.set({
    phone: d.phone,
    discipline: d.discipline,
    targetCountry: d.targetCountry,
    university: d.university,
    graduationYear: d.graduationYear || undefined,
    experience: d.experience,
    linkedin: d.linkedin,
    ...(d.timeZone ? { timeZone: d.timeZone } : {}),
    academics: d.academics.map((a) => {
      const old = a._id && prev.get(a._id);
      const changed = !old || old.stage !== a.stage || old.institution !== a.institution || old.result !== a.result;
      const { note, reviewedBy, reviewedAt, history = [] } = old ? old.toObject() : {};
      const entry = { ...(old ? { _id: old._id } : {}), stage: a.stage, institution: a.institution, result: a.result };
      if (!changed) return { ...entry, status: old.status, note, reviewedBy, reviewedAt, history };
      // An edited entry starts again as Pending. What it said before stays in its history.
      const was = old?.result ? [{ by: session.name, role: "candidate", action: "Edited", note: `Was: ${old.stage}, ${old.institution}, ${old.result}` }] : [];
      return { ...entry, status: "Pending", history: [...history, ...was].slice(-30) };
    }),
  });
  await profile.save();
  return Response.json({ ok: true });
});

/* The member answers a query on an academic entry. It goes back to GIC as Pending. */
export const PATCH = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const { academicId, reply } = z.object({ academicId: z.string(), reply: z.string().trim().min(2, "Write your answer.").max(1000) }).parse(await req.json());
  const profile = await CandidateProfile.findOne({ user: session.id });
  const a = profile.academics.id(academicId);
  if (!a || a.status !== "Query raised") return bad("There is no open query on this entry.", 404);
  a.status = "Pending";
  a.history.push({ by: session.name, role: "candidate", action: "Answered the query", note: reply });
  await profile.save();
  await notifyAdmins({ type: "document", title: "A member answered a query", body: `${session.name}: ${a.stage}`, link: "/admin/review?tab=academics" });
  return Response.json({ ok: true });
});
