/*
 * GIC Competency Index. Six domains, each scored 1 to 5 against the rubric, then weighted to 100.
 *   Final score = 0.40 x AI score + 0.60 x consultant score.
 *
 * The AI engine can assess four of the six domains from evidence (test, writing, documents).
 * Communication/presence and professional readiness need a live conversation, so only the
 * consultant scores those. The AI score is therefore the four AI domains rescaled to 100.
 */
export const DOMAINS = [
  { key: "technical", label: "Technical & domain competency", weight: 30, ai: true, criteria: "Applies engineering principles correctly, knows the relevant standards, explains design choices." },
  { key: "english", label: "English language proficiency", weight: 15, ai: true, criteria: "Understands questions, answers clearly, uses correct professional vocabulary." },
  { key: "communication", label: "Communication, confidence & presence", weight: 15, ai: false, criteria: "Structures answers, listens, stays calm and confident, suits the audience." },
  { key: "experience", label: "Experience & project exposure", weight: 15, ai: true, criteria: "Describes real projects, own responsibility, tools used and results." },
  { key: "credentials", label: "Academic & professional credentials", weight: 15, ai: true, criteria: "Degree, registration and certificates are relevant, consistent and verified." },
  { key: "readiness", label: "Professional readiness & adaptability", weight: 10, ai: false, criteria: "Understands the target workplace, takes feedback, has a realistic plan." },
];
export const AI_DOMAINS = DOMAINS.filter((d) => d.ai);
export const AI_WEIGHT = AI_DOMAINS.reduce((s, d) => s + d.weight, 0); // 75
export const W_AI = 0.4;
export const W_CONSULTANT = 0.6;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const clampScore = (n) => clamp(Number(n) || 1, 1, 5);
const pts = (d, score) => (clampScore(score) / 5) * d.weight;
const round1 = (n) => Math.round(n * 10) / 10;

/* AI raw score out of 100. Null until all four AI domains have a score. */
export function rawScore(domains = {}) {
  if (AI_DOMAINS.some((d) => domains[d.key]?.score == null)) return null;
  const total = AI_DOMAINS.reduce((s, d) => s + pts(d, domains[d.key].score), 0);
  return Math.round((total / AI_WEIGHT) * 100);
}

/* Consultant score out of 100 from the scorecard's six 1-5 scores. */
export function consultantScore(scores = {}) {
  if (DOMAINS.some((d) => scores[d.key] == null)) return null;
  return Math.round(DOMAINS.reduce((s, d) => s + pts(d, scores[d.key]), 0));
}

export const finalScore = (raw, consultant) =>
  raw == null || consultant == null ? null : Math.round(W_AI * raw + W_CONSULTANT * consultant);

export function band(score, integrity = "Clear") {
  if (integrity === "Flagged") return "Red"; // verified falsification is an automatic Red band
  if (score == null) return null;
  return score >= 75 ? "Green" : score >= 50 ? "Amber" : "Red";
}

/* Points earned per domain, for display. */
export const domainPoints = (domains = {}) =>
  DOMAINS.map((d) => ({ ...d, score: domains[d.key]?.score ?? null, points: domains[d.key]?.score != null ? round1(pts(d, domains[d.key].score)) : null }));
