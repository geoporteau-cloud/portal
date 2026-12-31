import { route, bad } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Doc, User, CandidateProfile } from "@/lib/models";
import { reviewProfile } from "@/lib/engine";
import { needConsent, guarded, recompute } from "@/lib/assessment";
import { tooMany, hit } from "@/lib/rateLimit";

/* Scores the Experience and Credentials domains from the profile, CV and document checks. */
export const POST = route(async () => {
  const { session, error } = await requireRole("candidate");
  if (error) return error;
  const noConsent = await needConsent(session.id);
  if (noConsent) return noConsent;
  if (tooMany(`aireview:${session.id}`, 5)) return bad("You have run the review several times recently. Please try again later.", 429);
  hit(`aireview:${session.id}`);

  const [user, profile, docs] = await Promise.all([
    User.findById(session.id).lean(),
    CandidateProfile.findOne({ user: session.id }),
    Doc.find({ user: session.id, status: { $ne: "Rejected" } }).sort({ createdAt: -1 }).lean(),
  ]);
  if (!profile.discipline || !profile.targetCountry) return bad("Complete your profile first.");
  const cv = docs.find((d) => d.label === "CV");
  if (!cv) return bad("Upload your CV first.");
  if (!docs.some((d) => d.label === "Degree transcript")) return bad("Upload your degree transcript first.");

  return guarded(async () => {
    const r = await reviewProfile({ user, profile: profile.toObject(), docs, cv });
    const now = new Date();
    profile.set("domains", { ...profile.domains, experience: { ...r.experience, updatedAt: now }, credentials: { ...r.credentials, updatedAt: now } });
    profile.markModified("domains");
    profile.review = { ranAt: now, cvSummary: r.cvSummary, missing: r.missing };
    await profile.save();
    await recompute(session.id);
    return Response.json({ ok: true });
  });
});
