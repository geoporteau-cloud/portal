import mammoth from "mammoth";
import { askJSON, SAFETY_NOTE } from "./ai";
import { readFile } from "./storage";
import { AI_DOMAINS, DOMAINS } from "./scoring";

/* ---------- helpers ---------- */
const str = { type: "string" };
const num = { type: "number" };
const strs = { type: "array", items: str };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const arr = (items) => ({ type: "array", items });
const clean = (s, n = 600) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, n);

const MIME_TO_BLOCK = { "application/pdf": "document", "image/jpeg": "image", "image/png": "image" };

/* Turns a stored file into Claude content blocks. DOCX is converted to text first. */
async function fileBlocks(doc, tag) {
  const data = await readFile(doc.storageKey);
  const open = { type: "text", text: `<candidate_material kind="${tag}" file="${clean(doc.fileName, 80).replace(/"/g, "")}">` };
  const close = { type: "text", text: "</candidate_material>" };
  const kind = MIME_TO_BLOCK[doc.mimeType];
  if (kind) {
    return [open, { type: kind, source: { type: "base64", media_type: doc.mimeType, data: data.toString("base64") } }, close];
  }
  const { value } = await mammoth.extractRawText({ buffer: data });
  return [open, { type: "text", text: value.slice(0, 60000) }, close];
}

const material = (tag, text) => [{ type: "text", text: `<candidate_material kind="${tag}">\n${text}\n</candidate_material>` }];

/* =====================================================================
 * 1. AI document check
 * ===================================================================== */
const DOC_SCHEMA = obj({
  detectedType: str,
  matchesLabel: { type: "boolean" },
  legible: { type: "boolean" },
  nameOnDocument: str,
  nameMatch: { type: "string", enum: ["match", "partial", "mismatch", "not_found"] },
  extracted: arr(obj({ field: str, value: str })),
  consistency: arr(obj({ item: str, status: { type: "string", enum: ["consistent", "inconsistent", "not_found"] }, detail: str })),
  flags: arr(obj({ severity: { type: "string", enum: ["info", "review", "serious"] }, text: str })),
  summary: str,
  confidence: { type: "string", enum: ["low", "medium", "high"] },
});

export async function checkDocument({ doc, user, profile }) {
  const claimed = (profile.academics || []).map((a) => `${a.stage}: ${a.institution || "-"} | ${a.result || "-"}`).join("\n");
  const system = `You are the document-checking engine for GIC, a programme that prepares Pakistani engineers for registration and work overseas.
You read ONE uploaded document and report what it shows. You do not decide anything about the applicant.
Rules:
- Say only what is visible in the document. Do not guess. Use empty strings or "not_found" when something is absent.
- "matchesLabel": does the document appear to be what the applicant labelled it as?
- "nameMatch": compare the name on the document with the account name (allow spelling variants, middle names and initials = "partial").
- "extracted": the key facts (institution, qualification, dates, grades/CGPA/band scores, registration numbers).
- "consistency": compare facts against what the applicant typed in their profile.
- "flags": anything a human reviewer should look at (inconsistent fonts or layout, edited-looking areas, impossible dates, results that disagree with the profile, missing seals or signatures where expected, low quality). Use "info" for minor notes, "review" for things a person should check, "serious" only for strong, specific signs of alteration or a clear contradiction. Flags are leads for human review, never accusations. If unsure, use a lower severity.
- Never state that a document is forged. Describe what you observe.
${SAFETY_NOTE}`;
  const content = [
    { type: "text", text: `Account name: ${clean(user.name, 120)}\nApplicant labelled this document: "${doc.label}"\nWhat the applicant entered in their profile:\n${clean(claimed, 1500) || "(nothing yet)"}\nUniversity: ${clean(profile.university, 120)}; graduation year: ${profile.graduationYear || "-"}\n\nHere is the document:` },
    ...(await fileBlocks(doc, doc.label)),
  ];
  const r = await askJSON({
    feature: "documents", system, content, schema: DOC_SCHEMA, effort: "medium", maxTokens: 6000,
    mock: () => ({
      detectedType: doc.label, matchesLabel: true, legible: true, nameOnDocument: user.name, nameMatch: "match",
      extracted: [{ field: "Note", value: "[mock] No real AI call was made." }], consistency: [],
      flags: doc.label === "Other" ? [{ severity: "review", text: "[mock] Sample flag for testing the review queue." }] : [],
      summary: "[mock] Placeholder result for development.", confidence: "low",
    }),
  });

  const flags = r.flags.map((f) => ({ severity: f.severity, text: clean(f.text, 400) })).slice(0, 12);
  if (!r.legible) flags.unshift({ severity: "review", text: "The AI could not read this document clearly." });
  if (!r.matchesLabel) flags.unshift({ severity: "review", text: `This does not look like the type chosen ("${doc.label}").` });
  const serious = flags.some((f) => f.severity !== "info") || r.nameMatch === "mismatch" || r.consistency.some((c) => c.status === "inconsistent");
  // The AI never rejects: anything unclear goes to a person at GIC.
  const status = serious ? "Flagged" : "Parsed";
  return {
    status,
    check: {
      ranAt: new Date(),
      detectedType: clean(r.detectedType, 80), matchesLabel: r.matchesLabel, legible: r.legible,
      nameOnDocument: clean(r.nameOnDocument, 120), nameMatch: r.nameMatch,
      extracted: r.extracted.slice(0, 20).map((e) => ({ field: clean(e.field, 60), value: clean(e.value, 200) })),
      consistency: r.consistency.slice(0, 12).map((c) => ({ item: clean(c.item, 100), status: c.status, detail: clean(c.detail, 300) })),
      flags, summary: clean(r.summary, 800), confidence: r.confidence,
    },
  };
}

/* =====================================================================
 * 2. English writing score
 * ===================================================================== */
const ENGLISH_SCHEMA = obj({
  scores: obj({ task: num, coherence: num, vocabulary: num, grammar: num }),
  band: num,
  offTopic: { type: "boolean" },
  strengths: strs,
  improvements: strs,
  corrections: arr(obj({ original: str, better: str, why: str })),
  summary: str,
});

export async function scoreEnglish({ prompt, text, discipline }) {
  const system = `You are an experienced IELTS-style writing examiner scoring a professional engineering writing task.
Score four criteria from 1 to 5 (whole or half numbers): task (does it answer the prompt, appropriate tone and content), coherence (organisation, paragraphing, linking), vocabulary (range, precision, technical and professional register), grammar (range and accuracy).
5 = fluent, near-native, rare errors; 4 = clear and effective, some errors; 3 = adequate, noticeable errors but meaning is clear; 2 = frequent errors that sometimes affect meaning; 1 = very limited.
Also give "band", an indicative IELTS Writing band from 1 to 9 in half steps. It is an estimate for guidance, not an official score.
Set "offTopic" true if the text does not respond to the prompt (then task must be 1).
Give up to 3 specific strengths, up to 4 improvements and up to 4 corrections quoting the applicant's own words. Be concrete and kind. Do not reward length for its own sake.
${SAFETY_NOTE}`;
  const content = [
    { type: "text", text: `Applicant's discipline: ${discipline}\nWriting prompt given to the applicant:\n${prompt}\n\nApplicant's response:` },
    ...material("english-writing", text),
  ];
  const r = await askJSON({
    feature: "english", system, content, schema: ENGLISH_SCHEMA, effort: "medium", maxTokens: 5000,
    mock: () => ({ scores: { task: 4, coherence: 3.5, vocabulary: 3.5, grammar: 3 }, band: 6.5, offTopic: false, strengths: ["[mock] Clear structure."], improvements: ["[mock] Vary sentence length."], corrections: [], summary: "[mock] Placeholder result for development." }),
  });
  const s = {};
  for (const k of ["task", "coherence", "vocabulary", "grammar"]) s[k] = Math.min(5, Math.max(1, Math.round(r.scores[k] * 2) / 2));
  if (r.offTopic) s.task = 1;
  const score = Math.round(((s.task + s.coherence + s.vocabulary + s.grammar) / 4) * 10) / 10;
  return {
    scores: s, score, band: Math.min(9, Math.max(1, Math.round(r.band * 2) / 2)),
    feedback: {
      offTopic: r.offTopic, summary: clean(r.summary, 800),
      strengths: r.strengths.slice(0, 3).map((x) => clean(x, 300)),
      improvements: r.improvements.slice(0, 4).map((x) => clean(x, 300)),
      corrections: r.corrections.slice(0, 4).map((c) => ({ original: clean(c.original, 300), better: clean(c.better, 300), why: clean(c.why, 300) })),
    },
  };
}

/* =====================================================================
 * 3. Adaptive technical test
 * ===================================================================== */
const QUESTION_SCHEMA = obj({ topic: str, question: str, options: strs, correctIndex: num, explanation: str });
const LEVELS = { 1: "foundation (first-year degree level)", 2: "graduate (final-year degree level)", 3: "early-career engineer (1-3 years)", 4: "experienced engineer (4-8 years)", 5: "senior / chartered level (8+ years)" };

export async function generateQuestion({ discipline, difficulty, targetCountry, asked }) {
  const system = `You write multiple-choice questions for a technical assessment of engineers preparing to practise in ${targetCountry || "an English-speaking country"}.
Write ONE question for the discipline "${discipline}" at difficulty ${difficulty} of 5: ${LEVELS[difficulty]}.
Rules: exactly 4 options; exactly one is correct; the wrong options are plausible mistakes; the question is self-contained, unambiguous and answerable without a calculator or external references (small mental arithmetic is fine); test understanding and judgement, not trivia or memorised clause numbers; the answer must be defensible under widely accepted engineering practice. Pick a topic different from those already asked. "correctIndex" is the zero-based index of the correct option. "explanation" is 1-3 sentences.`;
  const content = [{ type: "text", text: `Topics already asked (do not repeat):\n${asked.length ? asked.join("\n") : "(none)"}` }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const q = await askJSON({
      feature: "technical", system, content, schema: QUESTION_SCHEMA, effort: "medium", maxTokens: 3000,
      mock: () => {
        const n = asked.length + 1;
        return { topic: `Mock topic ${n}`, question: `[mock] Question ${n} (difficulty ${difficulty}) for ${discipline}: which option is correct?`, options: ["Correct answer", "Distractor B", "Distractor C", "Distractor D"], correctIndex: 0, explanation: "[mock] The first option is correct." };
      },
    });
    const idx = Math.round(q.correctIndex);
    if (q.options.length === 4 && idx >= 0 && idx < 4 && new Set(q.options).size === 4) {
      // Shuffle so the correct answer is not always in the same place.
      const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      return {
        topic: clean(q.topic, 100), difficulty, question: clean(q.question, 1200),
        options: order.map((i) => clean(q.options[i], 400)), correctIndex: order.indexOf(idx), explanation: clean(q.explanation, 800),
      };
    }
  }
  throw new Error("Could not generate a valid question.");
}

/* Staircase: a correct answer raises the next difficulty, a wrong one lowers it. */
export const nextDifficulty = (last) => Math.min(5, Math.max(1, last.difficulty + (last.correct ? 1 : -1)));

/* Ability = average of the last six items, each credited half a level up (correct) or down (wrong). */
export function abilityFrom(items) {
  const done = items.filter((i) => i.answeredIndex != null);
  const last = done.slice(-6);
  if (!last.length) return 3;
  const a = last.reduce((s, i) => s + i.difficulty + (i.correct ? 0.5 : -0.5), 0) / last.length;
  return Math.round(Math.min(5, Math.max(1, a)) * 10) / 10;
}

/* =====================================================================
 * 4. Profile review: experience and credentials domains
 * ===================================================================== */
const REVIEW_SCHEMA = obj({
  experience: obj({ score: num, note: str }),
  credentials: obj({ score: num, note: str }),
  cvSummary: str,
  missing: strs,
});

export async function reviewProfile({ user, profile, docs, cv }) {
  const academics = (profile.academics || []).map((a) => `${a.stage} | ${a.institution || "-"} | ${a.result || "-"} | GIC verification: ${a.status}`).join("\n");
  const checks = docs.map((d) => `- ${d.label} (${d.status}): ${d.aiCheck?.summary || "not yet checked"}${d.aiCheck?.flags?.length ? " | flags: " + d.aiCheck.flags.map((f) => `[${f.severity}] ${f.text}`).join("; ") : ""}`).join("\n");
  const system = `You are the profile-review engine for GIC. You score two domains for an engineer preparing to practise in ${profile.targetCountry || "an English-speaking country"}, each from 1 to 5 (half steps allowed), and justify each in 1-3 sentences.

EXPERIENCE & PROJECT EXPOSURE (from the CV and profile): 1 = none or not evidenced; 2 = internships or academic projects only; 3 = 1-3 years with some relevant project work; 4 = solid experience, several projects with real responsibility, relevant tools and standards; 5 = sustained, senior-level responsibility, international-standard projects, measurable outcomes. Score only what the CV evidences; vague claims score low. No CV = score 1.

ACADEMIC & PROFESSIONAL CREDENTIALS: 1 = missing or unverifiable; 2 = degree stated but little evidence; 3 = recognised degree with documents provided and consistent; 4 = strong results, documents consistent, English test and registration in progress or held; 5 = strong results, verified by GIC, English test meeting the target-country requirement, professional registration held. Lower the score for document flags, mismatches, or entries GIC has marked Query raised or Rejected. Entries still Pending are neutral, not negative.

"missing" lists up to 5 concrete things the applicant could add or fix to raise these scores. Do not invent facts. If something is not evidenced, say so.
${SAFETY_NOTE}`;
  const content = [
    { type: "text", text: `Applicant: ${clean(user.name, 120)}\nDiscipline: ${profile.discipline}; target country: ${profile.targetCountry}; university: ${clean(profile.university, 120)}; graduation year: ${profile.graduationYear || "-"}; stated experience: ${profile.experience}\n\nAcademic record:\n${clean(academics, 2000)}\n\nDocument check results:\n${clean(checks, 4000) || "(none)"}\n\nCV:` },
    ...(cv ? await fileBlocks(cv, "CV") : [{ type: "text", text: "(no CV uploaded)" }]),
  ];
  const r = await askJSON({
    feature: "review", system, content, schema: REVIEW_SCHEMA, effort: "medium", maxTokens: 5000,
    mock: () => ({ experience: { score: cv ? 3 : 1, note: "[mock] Placeholder." }, credentials: { score: 3, note: "[mock] Placeholder." }, cvSummary: "[mock] Placeholder.", missing: ["[mock] Add more project detail."] }),
  });
  const s = (x) => Math.min(5, Math.max(1, Math.round(x * 2) / 2));
  return {
    experience: { score: cv ? s(r.experience.score) : 1, note: clean(r.experience.note, 500) },
    credentials: { score: s(r.credentials.score), note: clean(r.credentials.note, 500) },
    cvSummary: clean(r.cvSummary, 800), missing: r.missing.slice(0, 5).map((m) => clean(m, 200)),
  };
}

/* =====================================================================
 * 5. Training plan
 * ===================================================================== */
const PLAN_SCHEMA = obj({
  headline: str,
  summary: str,
  timeframeMonths: num,
  priorities: arr(obj({
    domain: str, currentScore: num, targetScore: num, why: str,
    actions: arr(obj({ title: str, detail: str, weeks: num })),
    resources: strs,
  })),
  milestones: arr(obj({ week: num, goal: str })),
  countryNotes: str,
  nextStep: str,
});

export async function buildPlan({ user, profile, band, domainScores, scores, provisional, feedback }) {
  const lines = DOMAINS.map((d) => `${d.label} (${d.weight} pts): ${domainScores[d.key] != null ? domainScores[d.key] + " / 5" : "not yet scored"}`).join("\n");
  const system = `You write personalised development plans for engineers preparing to practise in ${profile.targetCountry || "an English-speaking country"} through GIC.
The applicant is in the ${band} band: Green (75-100) = global-ready, plan is about registration and job search; Amber (50-74) = a 3 to 12 month plan to close specific gaps; Red (below 50) = a foundation pathway, longer, focused on fundamentals.
Build a plan that is specific, realistic and sequenced. Rank "priorities" by how much they can raise the score (largest gap times weight first), at most 5. Each priority has 2-4 concrete actions with an honest duration in weeks. "resources" are names of well-known, real resources or bodies only (e.g. the target country's engineering registration body, a standard's name, a recognised course type); never include URLs, and never invent a named course or book you are unsure exists. "milestones" are checkpoints by week. "countryNotes" covers registration and assessment pathways for the target country in general terms, and says to confirm current requirements with the official body. ${provisional ? "This plan is PROVISIONAL: the applicant has not yet had a consultant session. Say so in the summary and note that it will be refreshed after their verified score." : ""}
Be encouraging but honest. Do not promise outcomes, visas or jobs.
${SAFETY_NOTE}`;
  const content = [
    { type: "text", text: `Applicant: ${clean(user.name, 120)}; discipline: ${profile.discipline}; target: ${profile.targetCountry}; experience: ${profile.experience}\nBand: ${band}\nAI score: ${scores.raw ?? "-"} / 100; consultant score: ${scores.consultant ?? "-"} / 100; verified score: ${scores.verified ?? "-"} / 100\n\nDomain scores:\n${lines}\n\nEvidence and feedback gathered so far:` },
    ...material("assessment-feedback", clean(feedback, 6000) || "(none)"),
  ];
  const r = await askJSON({
    feature: "plan", system, content, schema: PLAN_SCHEMA, effort: "high", maxTokens: 8000,
    mock: () => ({ headline: "[mock] Your development plan", summary: "[mock] Placeholder plan for development.", timeframeMonths: 6, priorities: [{ domain: "English language proficiency", currentScore: 3, targetScore: 4, why: "[mock]", actions: [{ title: "Write weekly", detail: "[mock] Practise technical writing.", weeks: 8 }], resources: ["[mock] Engineers Australia"] }], milestones: [{ week: 4, goal: "[mock] Retake the writing task" }], countryNotes: "[mock]", nextStep: "[mock] Book a consultant." }),
  });
  return {
    headline: clean(r.headline, 200), summary: clean(r.summary, 1500), timeframeMonths: Math.min(36, Math.max(1, Math.round(r.timeframeMonths))),
    priorities: r.priorities.slice(0, 5).map((p) => ({
      domain: clean(p.domain, 100), currentScore: p.currentScore, targetScore: p.targetScore, why: clean(p.why, 600),
      actions: p.actions.slice(0, 5).map((a) => ({ title: clean(a.title, 150), detail: clean(a.detail, 600), weeks: Math.min(104, Math.max(1, Math.round(a.weeks))) })),
      resources: p.resources.slice(0, 5).map((x) => clean(x, 150)),
    })),
    milestones: r.milestones.slice(0, 8).map((m) => ({ week: Math.min(104, Math.max(1, Math.round(m.week))), goal: clean(m.goal, 250) })),
    countryNotes: clean(r.countryNotes, 1200), nextStep: clean(r.nextStep, 400),
  };
}
