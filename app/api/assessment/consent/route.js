import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile } from "@/lib/models";

export const POST = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  await CandidateProfile.updateOne({ user: session.id }, { $set: { aiConsentAt: new Date() } });
  return Response.json({ ok: true });
});
