import { z } from "zod";
import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { CandidateProfile } from "@/lib/models";

/* The candidate agrees (or withdraws agreement) to GIC sharing their profile with partner institutes. */
export const POST = route(async (req) => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const { agree } = z.object({ agree: z.boolean() }).parse(await req.json());
  await CandidateProfile.updateOne({ user: session.id }, agree ? { $set: { placementConsentAt: new Date() } } : { $unset: { placementConsentAt: 1 } });
  return Response.json({ ok: true });
});
