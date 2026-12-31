"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { docLabel, docPill } from "@/lib/status";
import { TEST_QUESTIONS, TEST_COOLDOWN_DAYS, ENGLISH_COOLDOWN_DAYS, MAX_DOC_CHECKS } from "@/lib/options";

const sevPill = { info: "", review: "amber", serious: "red" };
const wc = (t) => (t.trim().match(/\S+/g) || []).length;

export default function Assessment() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api("/api/assessment").then(setD).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  if (!d) return <p className="text-muted">{err || "Loading…"}</p>;
  const done = d.domains.filter((x) => x.ai && x.score != null).length;

  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">AI assessment</div>
          <h1>Your assessment</h1>
          <p>Four steps build your AI score. A consultant then scores the rest in your session. Nothing here is final until your consultant verifies it.</p>
        </div>
        <span className="pill blue">{done} of 4 AI domains scored</span>
      </div>

      {!d.aiReady && <div className="notice red mb-4">The AI engine is not switched on yet, so assessments are unavailable. GIC will let you know when it opens.</div>}
      {!d.consent && <Consent onDone={load} />}

      <div className="flex flex-col gap-4">
        <Rules />
        <Scores d={d} />
        <Documents d={d} reload={load} locked={!d.consent || !d.aiReady} />
        <Review d={d} reload={load} locked={!d.consent || !d.aiReady} />
        <English d={d} reload={load} locked={!d.consent || !d.aiReady} />
        <Technical d={d} reload={load} locked={!d.consent || !d.aiReady} />
        {d.scores.raw != null && (
          <div className="card navy">
            <div className="eyebrow">Next</div>
            <h3 className="mt-1">Your AI assessment is complete</h3>
            <p className="text-muted mt-0">Book a consultant to verify your score, and build a development plan any time.</p>
            <div className="flex gap-2.5 flex-wrap"><Link className="btn gold" href="/candidate/find">Book a consultant</Link><Link className="btn ghost" href="/candidate/plan">Training plan</Link></div>
          </div>
        )}
      </div>
    </>
  );
}

function Consent({ onDone }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="card mb-4">
      <h3>Before you start</h3>
      <p className="mt-0">The AI engine reads your uploaded documents, your CV, your writing and your test answers, using Claude, an AI service from Anthropic. It produces scores and flags that GIC staff and your consultant can see. Documents are sent only to run your checks.</p>
      <p>AI results are an input, not a verdict: a person at GIC reviews anything flagged, and your final score is only released after a consultant session. See our <Link href="/privacy">privacy notice</Link>.</p>
      <label className="flex items-start gap-2 text-[13px] mb-3"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1" /> I agree to GIC processing my documents and answers with the AI engine for my assessment.</label>
      <button className="btn" disabled={!ok || busy} onClick={async () => { setBusy(true); await api("/api/assessment/consent", { method: "POST" }); onDone(); }}>Agree and continue</button>
    </div>
  );
}

function Rules() {
  return (
    <details className="card text-[13px]">
      <summary className="cursor-pointer font-semibold">How the assessment works: breaks, retakes and who decides</summary>
      <ul className="mb-0">
        <li><b>Breaks.</b> You can stop at any time and do the steps in any order. Each test answer is saved, and the test continues from the next question. Your English draft is kept in this browser until you submit it.</li>
        <li><b>Retakes.</b> English writing: after {ENGLISH_COOLDOWN_DAYS} days. Technical test: after {TEST_COOLDOWN_DAYS} days. Your newest result counts. Each uploaded file can be checked by the AI up to {MAX_DOC_CHECKS} times.</li>
        <li><b>Completion.</b> Your AI score appears when all four AI domains have a score.</li>
        <li><b>Who decides.</b> The AI only points things out. A person at GIC reviews every flag and makes the decision.</li>
        <li><b>Your data.</b> See the <Link href="/privacy">privacy policy</Link> for who can see your documents and how long they are kept.</li>
      </ul>
    </details>
  );
}

function Scores({ d }) {
  return (
    <div className="card">
      <h3>Scores by domain</h3>
      <div className="tablewrap">
        <table className="table">
          <thead><tr><th>Domain</th><th>Weight</th><th>AI (1–5)</th><th>Consultant (1–5)</th></tr></thead>
          <tbody>
            {d.domains.map((x) => (
              <tr key={x.key}>
                <td>{x.label}{x.note && <div className="text-muted text-[12px]">{x.note}</div>}</td>
                <td className="num">{x.weight} pts</td>
                <td className="num">{x.ai ? (x.score ?? "—") : <span className="text-muted">consultant only</span>}</td>
                <td className="num">{x.consultantScore ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-3 mt-3">
        <div className="stile"><div className="t">AI score</div><div className="v num">{d.scores.raw ?? "Pending"}</div></div>
        <div className="stile"><div className="t">Consultant score</div><div className="v num">{d.scores.consultant ?? "Pending"}</div></div>
        <div className="stile"><div className="t">Verified score</div><div className="v num">{d.scores.verified ?? "Pending"}</div>{d.band && <div className="s">{d.band} band{d.integrity === "Flagged" ? " (integrity flag)" : ""}</div>}</div>
      </div>
      {d.scorecard && <div className="notice green mt-3"><b>Consultant feedback.</b> Strengths: {d.scorecard.strengths} Areas to improve: {d.scorecard.gaps}{d.scorecard.recommendations && <> Recommendations: {d.scorecard.recommendations}</>}</div>}
      <p className="text-muted text-[12px] mb-0">Verified score = 40% AI score + 60% consultant score. The AI score covers the four AI domains, scaled to 100. The consultant scores all six. Each domain counts by its weight. Green is 75 and above, Amber 50 to 74, Red below 50.</p>
    </div>
  );
}

function useAction(reload) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (key, fn) => {
    setBusy(key); setErr("");
    try { await fn(); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  return { busy, err, run };
}

function Documents({ d, reload, locked }) {
  const { busy, err, run } = useAction(reload);
  return (
    <div className="card">
      <h3>Step 1 · Document check</h3>
      <p className="text-muted mt-0">The AI reads each document, extracts the key facts and compares them with your profile. Upload documents on <Link href="/candidate/profile">your profile</Link>.</p>
      {d.docs.length === 0 && <p className="text-muted">No documents yet.</p>}
      {d.docs.map((x) => (
        <div key={x.id} className="py-2.5 border-b border-line last:border-b-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span><b>{x.label}</b> <small className="text-muted">{x.fileName}</small></span>
            <span className="flex items-center gap-2">
              <span className={`pill ${docPill(x.status)}`}>{docLabel(x.status)}</span>
              {["Uploaded", "Parsed", "Verified"].includes(x.status) && x.checks < MAX_DOC_CHECKS && (
                <button className="btn ghost sm" disabled={locked || busy === x.id} onClick={() => run(x.id, () => api(`/api/documents/${x.id}/check`, { method: "POST" }))}>{busy === x.id ? "Checking…" : x.checks ? "Check again" : "Run check"}</button>
              )}
            </span>
          </div>
          {["Query raised", "Rejected"].includes(x.status) && <p className="text-[13px] my-1.5">GIC needs something from you. <Link href="/candidate/profile#documents">Open your documents</Link></p>}
          {x.summary && <p className="text-[13px] my-1.5">{x.summary}</p>}
          {x.flags.length > 0 && <ul className="text-[13px] my-1">{x.flags.map((f, i) => <li key={i}><span className={`pill ${sevPill[f.severity]}`}>{f.severity}</span> {f.text}</li>)}</ul>}
        </div>
      ))}
      {err && <p className="err mt-2">{err}</p>}
    </div>
  );
}

function Review({ d, reload, locked }) {
  const { busy, err, run } = useAction(reload);
  const exp = d.domains.find((x) => x.key === "experience");
  const cred = d.domains.find((x) => x.key === "credentials");
  return (
    <div className="card">
      <h3>Step 2 · Profile review <span className="pill ml-2">{exp.score != null ? "Done" : "To do"}</span></h3>
      <p className="text-muted mt-0">Scores your experience and credentials from your CV, academic record and document checks. Needs your CV and degree transcript.</p>
      {exp.score != null && (
        <div className="flex flex-col gap-1.5 text-[13px] mb-3">
          <div><b>Experience · {exp.score} / 5.</b> {exp.note}</div>
          <div><b>Credentials · {cred.score} / 5.</b> {cred.note}</div>
          {d.review?.missing?.length > 0 && <div><b>To raise these scores:</b><ul className="my-1">{d.review.missing.map((m, i) => <li key={i}>{m}</li>)}</ul></div>}
        </div>
      )}
      <button className="btn" disabled={locked || busy === "r"} onClick={() => run("r", () => api("/api/assessment/review", { method: "POST" }))}>{busy === "r" ? "Reviewing… this can take a minute" : exp.score != null ? "Run again" : "Run profile review"}</button>
      {err && <p className="err mt-2">{err}</p>}
    </div>
  );
}

function English({ d, reload, locked }) {
  const [info, setInfo] = useState(null);
  const [text, setText] = useState("");
  const { busy, err, run } = useAction(reload);
  // The draft stays in this browser, so a closed tab or a lost connection does not lose it.
  useEffect(() => { setText(localStorage.getItem("gic:english") || ""); }, []);
  const write = (v) => { setText(v); v ? localStorage.setItem("gic:english", v) : localStorage.removeItem("gic:english"); };
  useEffect(() => { api("/api/assessment/english").then(setInfo).catch(() => {}); }, []);
  const last = d.english.attempts[0];
  const n = wc(text);
  const wait = d.english.canRetakeAt;
  return (
    <div className="card">
      <h3>Step 3 · English writing <span className="pill ml-2">{last ? "Done" : "To do"}</span></h3>
      {last && (
        <div className="mb-3">
          <p className="mt-0 mb-1"><b className="num">{last.score} / 5</b> · indicative writing band <b className="num">{last.band}</b> · {pkTime(last.createdAt, { dateStyle: "medium" })}</p>
          <p className="text-[13px] my-1">{last.feedback.summary}</p>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-2 text-[13px]">
            <div><b>Strengths</b><ul className="my-1">{last.feedback.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            <div><b>To improve</b><ul className="my-1">{last.feedback.improvements.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          </div>
          {last.feedback.corrections.length > 0 && <details className="text-[13px]"><summary>Corrections</summary>{last.feedback.corrections.map((c, i) => <p key={i} className="my-1.5">“{c.original}” → “{c.better}”<br /><span className="text-muted">{c.why}</span></p>)}</details>}
        </div>
      )}
      {wait ? <p className="text-muted m-0">You can retake this on {pkTime(wait, { dateStyle: "medium" })}.</p> : info && (
        <>
          <div className="notice mb-2.5">{info.prompt}</div>
          <textarea className="input min-h-48 w-full" value={text} onChange={(e) => write(e.target.value)} aria-label="Your response" placeholder="Write your response here…" disabled={locked} />
          <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
            <small className={n < info.min || n > info.max ? "text-muted" : "ok"}>{n} words · write {info.min}–{info.max}. Your own work only: copying or AI-written text defeats the purpose and your consultant will hear your English live.</small>
            <button className="btn" disabled={locked || busy === "e" || n < info.min || n > info.max} onClick={() => run("e", async () => { await api("/api/assessment/english", { method: "POST", body: { text } }); write(""); })}>{busy === "e" ? "Scoring…" : "Submit for scoring"}</button>
          </div>
        </>
      )}
      {err && <p className="err mt-2">{err}</p>}
    </div>
  );
}

function Technical({ d, reload, locked }) {
  const t = d.technical;
  const [q, setQ] = useState(null);
  const [fb, setFb] = useState(null);
  const [result, setResult] = useState(null);
  const [pick, setPick] = useState(null);
  const { busy, err, run } = useAction(async () => {});

  useEffect(() => {
    if (t.state === "active") api("/api/assessment/technical").then((r) => setQ(r.question)).catch(() => {});
  }, [t.state]);

  const post = (body) => api("/api/assessment/technical", { method: "POST", body });
  const start = () => run("s", async () => { const r = await post({ action: "start" }); setQ(r.question); setResult(null); setFb(null); setPick(null); });
  const submit = () => run("a", async () => {
    let r;
    try { r = await post({ action: "answer", index: pick }); } catch (e) {
      // If the answer was saved but the next question failed, the server has no open question: offer "Continue the test".
      const now = await api("/api/assessment/technical").catch(() => null);
      if (now?.active) { setQ(now.question); if (!now.question) { setPick(null); reload(); } }
      throw e;
    }
    setFb(r.feedback); setPick(null);
    if (r.done) { setQ(null); setResult(r); reload(); } else setQ(r.question);
  });

  return (
    <div className="card">
      <h3>Step 4 · Technical test <span className="pill ml-2">{t.state === "cooldown" || result ? "Done" : t.state === "active" ? "In progress" : "To do"}</span></h3>
      <p className="text-muted mt-0">{TEST_QUESTIONS} multiple-choice questions in your discipline. The difficulty adapts: correct answers lead to harder questions. You can't go back, and you see the explanation after each answer.</p>
      {result && <div className="notice green mb-3"><b>Finished.</b> {result.correct} of {result.total} correct · technical score <b className="num">{result.score} / 5</b>.</div>}
      {!result && t.state === "cooldown" && <p className="m-0">Technical score <b className="num">{t.score} / 5</b>. You can retake the test on {pkTime(t.retakeAt, { dateStyle: "medium" })}.</p>}
      {fb && <div className={`notice ${fb.correct ? "green" : "red"} mb-3`}><b>{fb.correct ? "Correct." : "Not quite."}</b> {fb.explanation}</div>}
      {q ? (
        <div>
          <div className="eyebrow">Question {q.number} of {q.total}</div>
          <p className="mt-1 mb-3 font-semibold">{q.question}</p>
          <div className="flex flex-col gap-2">
            {q.options.map((o, i) => (
              <label key={i} className={`flex items-start gap-2 px-3 py-2.5 rounded-lg border cursor-pointer ${pick === i ? "border-navy bg-soft" : "border-line"}`}>
                <input type="radio" name="opt" checked={pick === i} onChange={() => setPick(i)} className="mt-1" /> <span>{o}</span>
              </label>
            ))}
          </div>
          <button className="btn mt-3" disabled={pick == null || busy === "a"} onClick={submit}>{busy === "a" ? "Checking…" : q.number === q.total ? "Finish" : "Submit answer"}</button>
        </div>
      ) : (
        t.state !== "cooldown" && !result && <button className="btn" disabled={locked || busy === "s"} onClick={start}>{busy === "s" ? "Preparing…" : t.state === "active" ? "Continue the test" : "Start the test"}</button>
      )}
      {err && <p className="err mt-2">{err}</p>}
    </div>
  );
}
