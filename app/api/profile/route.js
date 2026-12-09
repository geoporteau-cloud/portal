import { z } from "zod";
import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { User, CandidateProfile, Doc } from "@/lib/models";

/* Profile completeness: each item counts equally. */
function completeness(user, p, docs) {
  const checks = [
    !!user.name,
    !!p.discipline,
    !!p.targetCountry,
    !!p.university,
    !!p.experience,
    !!p.phone,
    (p.academics || []).filter((a) => a.institution && a.result).length >= 3,
    docs.some((d) => d.label === "Degree transcript"),
    docs.some((d) => d.label === "CV"),
    docs.some((d) => d.label === "IELTS TRF"),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export const GET = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const user = await User.findById(session.id).select("name email memberId").lean();
  // adminNote is GIC's private note and must never reach the candidate.
  const profile = await CandidateProfile.findOne({ user: session.id }).select("-adminNote").lean();
  const docs = await Doc.find({ user: session.id }).select("label").lean();
  return Response.json({ user, profile, completeness: completeness(user, profile, docs) });
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  phone: z.string().trim().max(30).optional().default(""),
  discipline: z.string().trim().max(60),
  targetCountry: z.string().trim().max(60),
  university: z.string().trim().max(120).optional().default(""),
  graduationYear: z.union([z.null(), z.coerce.number().int().min(1970, "Check the graduation year.").max(2100)]).optional(),
  experience: z.string().trim().max(40),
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
    academics: d.academics.map((a) => {
      const old = a._id && prev.get(a._id);
      const changed = !old || old.institution !== a.institution || old.result !== a.result;
      return { ...(old ? { _id: old._id } : {}), stage: a.stage, institution: a.institution, result: a.result, status: changed ? "Pending" : old.status };
    }),
  });
  await profile.save();
  return Response.json({ ok: true });
});
