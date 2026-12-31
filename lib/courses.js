/* Links the course catalogue to a member's weak domains. Pure, so it can be tested on its own. */
const FIELD = {
  Civil: ["Civil Engineering"], Structural: ["Civil Engineering"], Geotechnical: ["Civil Engineering"], Transport: ["Civil Engineering"],
  Mechanical: ["Mechanical Engineering"], Electrical: ["Electrical Engineering"],
  "Software and IT": ["Software and IT", "Cybersecurity"], "AI and data": ["AI and Data", "Software and IT"],
};
const GOOD = 4; // a domain at 4 of 5 or above is not treated as a gap

const fits = {
  technical: (c, d) => (FIELD[d] || []).includes(c.field),
  english: (c) => /english|ielts|writing|report/i.test(`${c.topic} ${c.title}`),
  communication: (c) => c.category === "Soft skills",
  experience: (c) => c.category === "Local experience and culture",
  credentials: (c) => c.category === "Professional practice",
  readiness: (c) => c.category === "Career and job search",
};

/* domains: [{ key, label, score }] with the best score known. Returns up to `max` courses, largest gap first. */
export function recommend(courses, domains, { discipline, targetCountry, max = 6 }) {
  const gaps = domains.filter((d) => d.score != null && d.score < GOOD).sort((a, b) => a.score - b.score);
  const market = (c) => !c.targetMarket || /^all/i.test(c.targetMarket) || !targetCountry || c.targetMarket.toLowerCase().includes(targetCountry.toLowerCase());
  const lists = gaps.map((g) => {
    const level = g.score < 2.5 ? "Foundation" : g.score < 3.5 ? "Intermediate" : "Advanced";
    const rank = (c) => (g.key === "technical" && `${c.topic} ${c.title}`.toLowerCase().includes((discipline || "").toLowerCase()) ? 2 : 0) + (c.level === level ? 1 : 0);
    return courses.filter((c) => fits[g.key]?.(c, discipline) && market(c)).sort((a, b) => rank(b) - rank(a)).map((c) => ({ course: c, reason: `${g.label}: ${g.score} / 5` }));
  });
  const out = [], seen = new Set();
  for (let i = 0; out.length < max && lists.some((l) => l[i]); i++)
    for (const l of lists) if (l[i] && !seen.has(l[i].course.courseId) && out.length < max) { seen.add(l[i].course.courseId); out.push(l[i]); }
  return out;
}

export const progressOf = (e, course) => (e.status === "Completed" ? 100 : course?.sessions ? Math.min(100, Math.round(((e.sessionsDone || 0) / course.sessions) * 100)) : 0);
