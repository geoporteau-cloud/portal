import { route } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { Course, Enrolment, CandidateProfile, Scorecard } from "@/lib/models";
import { DOMAINS } from "@/lib/scoring";
import { recommend, progressOf } from "@/lib/courses";

/* Course catalogue. Filters: category, field, level. Members also get their enrolments and suggestions for their skill gaps. */
export const GET = route(async (req) => {
  const { session, error } = await requireRole();
  if (error) return error;
  const q = new URL(req.url).searchParams;
  const all = await Course.find({}).sort({ courseId: 1 }).select("-__v -createdAt -updatedAt").lean();
  const keep = (k) => { const v = q.get(k); return !v || v.startsWith("All") ? () => true : (c) => c[k] === v; };
  const courses = all.filter(keep("category")).filter(keep("field")).filter(keep("level"));
  const uniq = (k) => [...new Set(all.map((c) => c[k]).filter(Boolean))].sort();
  const out = { courses, options: { category: uniq("category"), field: uniq("field"), level: ["Foundation", "Intermediate", "Advanced"] } };
  if (session.role !== "candidate") return Response.json(out);

  const [mine, profile, card] = await Promise.all([
    Enrolment.find({ user: session.id }).sort({ updatedAt: -1 }).lean(),
    CandidateProfile.findOne({ user: session.id }).select("domains discipline targetCountry").lean(),
    Scorecard.findOne({ candidate: session.id }).sort({ submittedAt: -1 }).select("scores recommendations").lean(),
  ]);
  const by = new Map(all.map((c) => [String(c._id), c]));
  // The consultant's score counts first; the AI score fills in until there is one.
  const domains = DOMAINS.map((d) => ({ key: d.key, label: d.label, score: card?.scores?.[d.key] ?? profile?.domains?.[d.key]?.score ?? null }));
  const enrolled = new Set(mine.filter((e) => e.status !== "Withdrawn").map((e) => String(e.course)));
  return Response.json({
    ...out,
    scored: domains.some((d) => d.score != null),
    advice: card?.recommendations || "",
    recommended: recommend(all.filter((c) => !enrolled.has(String(c._id))), domains, profile || {}),
    enrolments: mine.filter((e) => by.has(String(e.course))).map((e) => { const c = by.get(String(e.course)); return { course: String(e.course), title: c.title, status: e.status, sessionsDone: e.sessionsDone, sessions: c.sessions, progress: progressOf(e, c), completedAt: e.completedAt }; }),
  });
});
