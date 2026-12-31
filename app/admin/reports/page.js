"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import Funnel from "@/components/Funnel";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";
import { docLabel } from "@/lib/status";

const Tally = ({ title, rows, name = (x) => x }) => (
  <div className="card"><h3>{title}</h3>{Object.keys(rows).length === 0 ? <p className="text-muted m-0">None.</p> : Object.entries(rows).map(([k, n]) => <div key={k} className="flex justify-between text-[13px] py-1 border-b border-line last:border-b-0"><span>{name(k)}</span><b className="num">{n}</b></div>)}</div>
);
const Averages = ({ title, rows }) => (
  <div className="card"><h3>{title}</h3>{rows.map((x) => (
    <div key={x.key} className="grid grid-cols-[minmax(0,1fr)_80px_70px] mob:grid-cols-[minmax(0,1fr)_120px_70px] items-center gap-3 text-[13px] py-1">
      <span>{x.label}</span><div className="bar"><i style={{ width: `${((x.avg || 0) / 5) * 100}%` }} /></div><span className="num text-right">{x.avg ?? "—"} <span className="text-muted">n={x.n}</span></span>
    </div>))}</div>
);

const Table = ({ rows, title }) => (
  <div className="card">
    <h3>{title}</h3>
    <div className="tablewrap"><table className="table">
      <thead><tr><th></th><th>Members</th><th>AI assessed</th><th>Verified</th><th>Avg AI</th><th>Avg verified</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="num">{r.members}</td><td className="num">{r.assessed}</td><td className="num">{r.verified}</td><td className="num">{r.avgRaw ?? "—"}</td><td className="num">{r.avgVerified ?? "—"}</td></tr>)}</tbody>
    </table></div>
  </div>
);

export default function Reports() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ discipline: "", country: "", stage: "", from: "", to: "" });
  const active = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => {
    let live = true;
    api("/api/admin/reports?" + new URLSearchParams(active)).then((r) => { if (live) { setErr(""); setD(r); } }).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [f]);
  if (!d) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  const top = Math.max(1, ...d.bookingsPerWeek.map((w) => w.n));
  const tokens = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : n);

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Reports</h1><p>How the programme is performing, and what the AI costs.</p></div>
        <div className="flex flex-wrap gap-2.5 print:hidden"><a className="btn ghost" href={"/api/admin/export?" + new URLSearchParams({ ...active, type: "members" })}>Members CSV</a>{["placements", "sessions", "courses"].map((t) => <a key={t} className="btn ghost" href={`/api/admin/export?type=${t}`}>All {t} CSV</a>)}<button className="btn" onClick={() => window.print()}>Save as PDF</button></div>
      </div>
      <div className="card mb-4 grid gap-3 grid-cols-1 mob:grid-cols-2 desk:grid-cols-5 print:hidden">
        <div className="field"><label htmlFor="d">Discipline</label><select id="d" value={f.discipline} onChange={set("discipline")}><option value="">All</option>{DISCIPLINES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="field"><label htmlFor="c">Target country</label><select id="c" value={f.country} onChange={set("country")}><option value="">All</option>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="field"><label htmlFor="s">Reached stage</label><select id="s" value={f.stage} onChange={set("stage")}><option value="">All</option>{d.funnel.slice(1).map(([l, , k]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor="fr">Registered from</label><input id="fr" type="date" value={f.from} onChange={set("from")} /></div>
        <div className="field"><label htmlFor="to">Registered to</label><input id="to" type="date" value={f.to} onChange={set("to")} /></div>
      </div>
      {err && <p className="err">{err}</p>}
      <p className="text-[13px]"><b>{d.members}</b> member{d.members === 1 ? "" : "s"} in this report. {Object.entries(active).map(([k, v]) => `${k}: ${k === "stage" ? d.funnel.find((r) => r[2] === v)?.[0] || v : v}`).join(" · ")}</p>
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 grid-cols-1 desk:grid-cols-2">
          <div className="card"><h3>Candidate journey</h3><Funnel rows={d.funnel} query={active} /></div>
          <Averages title="AI domain averages (1–5)" rows={d.domainAvg} />
        </div>
        <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-4">
          <Tally title="Documents" rows={d.docStatus} name={docLabel} />
          <Tally title="Academic entries" rows={d.entries} />
          <Tally title="Sessions" rows={d.sessionStatus} />
          <Tally title="Training" rows={{ "Members with a plan": d.plans.any, "Plan based on verified score": d.plans.final, ...Object.fromEntries(Object.entries(d.enrolStatus).map(([k, n]) => [`Courses: ${k}`, n])) }} />
        </div>
        <Averages title={`Consultant assessments: ${d.consultant.scorecards} scorecards, average ${d.consultant.avg ?? "—"} / 100`} rows={d.consultant.domains} />
        <div className="grid gap-4 grid-cols-1 desk:grid-cols-2"><Table rows={d.byDiscipline} title="By discipline" /><Table rows={d.byCountry} title="By target country" /></div>
        <div className="grid gap-4 grid-cols-1 desk:grid-cols-2">
          <div className="card">
            <h3>Sessions booked, last 12 weeks</h3>
            <div className="flex items-end gap-1.5 h-32">
              {d.bookingsPerWeek.map((w, i) => <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1" title={`Week of ${pkTime(w.week, { dateStyle: "medium" })}: ${w.n}`}><span className="text-[11px] num">{w.n || ""}</span><div className="w-full bg-blue rounded-t" style={{ height: `${(w.n / top) * 100}%`, minHeight: w.n ? 3 : 1 }} /></div>)}
            </div>
          </div>
          <div className="card">
            <h3>Internship pipeline</h3>
            {Object.keys(d.placementStages).length === 0 ? <p className="text-muted m-0">No placements yet.</p> : Object.entries(d.placementStages).map(([s, n]) => <div key={s} className="flex justify-between text-[13px] py-1 border-b border-line last:border-b-0"><span>{s}</span><b className="num">{n}</b></div>)}
          </div>
        </div>
        <div className="card">
          <h3>AI usage, last 30 days (all members)</h3>
          {d.aiUsage.length === 0 ? <p className="text-muted m-0">No AI calls recorded yet.</p> : (
            <div className="tablewrap"><table className="table">
              <thead><tr><th>Feature</th><th>Calls</th><th>Input tokens</th><th>Output tokens</th><th>Est. cost (USD)</th></tr></thead>
              <tbody>
                {d.aiUsage.map((u) => <tr key={u.feature}><td>{u.feature}</td><td className="num">{u.calls}</td><td className="num">{tokens(u.inputTokens)}</td><td className="num">{tokens(u.outputTokens)}</td><td className="num">{u.cost ?? "—"}</td></tr>)}
                {d.aiCostTotal != null && <tr><td><b>Total</b></td><td /><td /><td /><td className="num"><b>{d.aiCostTotal}</b></td></tr>}
              </tbody>
            </table></div>
          )}
          {!d.aiCostEstimated && <p className="text-muted text-[12px] mb-0 mt-2">To show estimated cost, set <code>AI_PRICE_IN_PER_MTOK</code> and <code>AI_PRICE_OUT_PER_MTOK</code> (USD per million tokens, from your model's price) in the server settings. Real spend is on the Anthropic console.</p>}
        </div>
      </div>
    </>
  );
}
