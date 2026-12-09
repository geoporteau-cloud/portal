"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

const sevPill = { info: "", review: "amber", serious: "red" };
const STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const RUBRIC = { 1: "Well below the standard", 2: "Below the standard", 3: "Meets the minimum standard", 4: "Good, ready with minor gaps", 5: "Strong, clearly ready" };

export default function Scorecard() {
  const { id } = useParams();
  const router = useRouter();
  const [p, setP] = useState(null);
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api(`/api/consultant/prep/${id}`).then((r) => {
      setP(r);
      setForm({ scores: Object.fromEntries(r.domains.map((d) => [d.key, r.scorecard?.scores?.[d.key] ?? 3])), strengths: r.scorecard?.strengths || "", gaps: r.scorecard?.gaps || "", notes: r.scorecard?.notes || "" });
    }).catch((e) => setErr(e.message));
  }, [id]);

  if (!p || !form) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  const total = Math.round(p.domains.reduce((s, d) => s + (form.scores[d.key] / 5) * d.weight, 0));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await api("/api/consultant/scorecard", { method: "POST", body: { bookingId: id, ...form } }); setSaved(true); setTimeout(() => router.push("/consultant"), 1200); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  const c = p.candidate;
  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">Candidate prep pack and scorecard</div><h1>{c.name}</h1><p>{c.memberId} · {[c.discipline, c.targetCountry, c.university].filter(Boolean).join(" · ")} · session {pkTime(p.booking.start)} PKT</p></div>
        <Link className="btn ghost" href="/consultant">Back to queue</Link>
      </div>
      {c.integrity !== "Clear" && <div className="notice red mb-4">GIC integrity status: <b>{c.integrity}</b>. Check with GIC before releasing a score.</div>}
      <div className="grid gap-4 grid-cols-1 desk:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-4">
          <div className="card">
            <h3>What the AI found</h3>
            <p className="mt-0 text-[13px] text-muted">AI score {p.ai.raw ?? "not complete"} / 100. Use this to focus your questions. Judge the candidate yourself.</p>
            <div className="tablewrap"><table className="table"><thead><tr><th>Domain</th><th>AI (1–5)</th></tr></thead><tbody>
              {p.ai.domains.map((d) => <tr key={d.key}><td>{d.label}{d.note && <div className="text-muted text-[12px]">{d.note}</div>}</td><td className="num">{d.score ?? "—"}</td></tr>)}
            </tbody></table></div>
            {p.ai.cvSummary && <p className="text-[13px]"><b>CV summary.</b> {p.ai.cvSummary}</p>}
            {p.ai.technical && <p className="text-[13px] my-1.5"><b>Technical test.</b> {p.ai.technical.correct} of {p.ai.technical.total} correct, score {p.ai.technical.score}. {p.ai.technical.topicsMissed.length > 0 && <>Missed topics: {p.ai.technical.topicsMissed.join(", ")}.</>}</p>}
            {p.ai.english && <p className="text-[13px] my-1.5"><b>English writing.</b> Indicative band {p.ai.english.band}. {p.ai.english.summary}</p>}
            {p.ai.missing.length > 0 && <p className="text-[13px] my-1.5"><b>Gaps the AI noted.</b> {p.ai.missing.join(" · ")}</p>}
          </div>
          <div className="card">
            <h3>Academic record and documents</h3>
            <div className="tablewrap"><table className="table"><thead><tr><th>Stage</th><th>Institution</th><th>Result</th><th>GIC</th></tr></thead><tbody>
              {p.academics.map((a, i) => <tr key={i}><td>{a.stage}</td><td>{a.institution}</td><td>{a.result}</td><td><span className={`pill ${a.status === "Verified" ? "green" : a.status === "Pending" ? "" : "amber"}`}>{a.status}</span></td></tr>)}
            </tbody></table></div>
            {p.docs.map((d) => (
              <div key={d.id} className="py-2 border-t border-line text-[13px]">
                <a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer"><b>{d.label}</b></a> <span className="text-muted">{d.fileName}</span> <span className={`pill ${d.status === "Parsed" ? "green" : d.status === "Flagged" ? "amber" : ""}`}>{d.status}</span>
                {d.summary && <div>{d.summary}</div>}
                {d.flags.map((f, i) => <div key={i}><span className={`pill ${sevPill[f.severity]}`}>{f.severity}</span> {f.text}</div>)}
              </div>
            ))}
          </div>
        </div>

        <form className="card" onSubmit={submit}>
          <h3>Scorecard</h3>
          {!p.booking.sessionStarted && <div className="notice mb-3">You can submit once the session has started. You can fill it in now.</div>}
          {p.scorecard && <div className="notice green mb-3">Submitted {pkTime(p.scorecard.submittedAt)} PKT. You can correct it for 72 hours.</div>}
          {p.domains.map((d) => (
            <div className="field mb-3" key={d.key}>
              <label htmlFor={d.key}>{d.label} <span className="text-muted font-normal">· {d.weight} pts{d.ai ? " · AI also scores this" : ""}</span></label>
              <div className="flex items-center gap-3">
                <input id={d.key} type="range" min="1" max="5" step="0.5" value={form.scores[d.key]} onChange={(e) => setForm({ ...form, scores: { ...form.scores, [d.key]: Number(e.target.value) } })} className="flex-1 !min-h-0 !p-0" list="steps" />
                <b className="num w-8 text-right">{form.scores[d.key]}</b>
              </div>
              <small className="text-muted">{RUBRIC[Math.round(form.scores[d.key])]}</small>
            </div>
          ))}
          <datalist id="steps">{STEPS.map((s) => <option key={s} value={s} />)}</datalist>
          <p className="my-2"><b>Consultant score: <span className="num">{total} / 100</span></b></p>
          <div className="field mb-3"><label htmlFor="st">Strengths (shown to the candidate)</label><textarea id="st" rows={3} value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} required minLength={10} /></div>
          <div className="field mb-3"><label htmlFor="gp">What to improve (shown to the candidate)</label><textarea id="gp" rows={3} value={form.gaps} onChange={(e) => setForm({ ...form, gaps: e.target.value })} required minLength={10} /></div>
          <div className="field mb-3"><label htmlFor="nt">Private notes (GIC only)</label><textarea id="nt" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          {err && <p className="err">{err}</p>}
          {saved && <p className="ok">Submitted. The candidate has been notified.</p>}
          <button className="btn" disabled={busy || !p.booking.sessionStarted}>{busy ? "Submitting…" : p.scorecard ? "Update scorecard" : "Submit scorecard"}</button>
        </form>
      </div>
    </>
  );
}
