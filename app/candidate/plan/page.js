"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

const bandPill = { Green: "green", Amber: "amber", Red: "red" };

export default function Plan() {
  const [plan, setPlan] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api("/api/plan").then((r) => setPlan(r.plan)).catch((e) => setErr(e.message)); }, []);

  async function generate() {
    setBusy(true); setErr("");
    try { setPlan((await api("/api/plan", { method: "POST" })).plan); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  const c = plan?.content;
  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">Development plan</div><h1>Your training plan</h1><p>A step-by-step plan built from your scores and feedback. It is guidance, not a guarantee of any outcome.</p></div>
        <div className="flex items-center gap-2.5">
          {plan && <span className={`pill ${bandPill[plan.band] || ""}`}>{plan.band} band</span>}
          <button className="btn" onClick={generate} disabled={busy}>{busy ? "Building your plan… this can take a minute" : plan ? "Refresh plan" : "Build my plan"}</button>
        </div>
      </div>
      {err && <p className="err">{err} {err.includes("Finish the AI assessment") && <Link href="/candidate/assessment">Go to assessment</Link>}</p>}
      {plan === undefined ? <p className="text-muted">Loading…</p> : !plan ? (
        <div className="card"><p className="m-0">You don't have a plan yet. Complete your <Link href="/candidate/assessment">AI assessment</Link>, then build your plan here. You can refresh it after your consultant session.</p></div>
      ) : (
        <div className="flex flex-col gap-4">
          {plan.provisional && <div className="notice">This plan is <b>provisional</b>: it uses your AI score only. Refresh it after your consultant session for a plan based on your verified score.</div>}
          <div className="card">
            <h3>{c.headline}</h3>
            <p className="mt-0">{c.summary}</p>
            <p className="text-muted text-[13px] mb-0">Suggested timeframe: about {c.timeframeMonths} month{c.timeframeMonths === 1 ? "" : "s"} · generated {pkTime(plan.createdAt, { dateStyle: "medium" })}</p>
          </div>
          {c.priorities.map((p, i) => (
            <div className="card" key={i}>
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0">{i + 1}. {p.domain}</h3><span className="pill blue">{p.currentScore} → {p.targetScore} / 5</span></div>
              <p className="text-muted">{p.why}</p>
              <div className="tablewrap"><table className="table"><thead><tr><th>Action</th><th>Weeks</th></tr></thead><tbody>
                {p.actions.map((a, j) => <tr key={j}><td><b>{a.title}</b><div className="text-[13px]">{a.detail}</div></td><td className="num">{a.weeks}</td></tr>)}
              </tbody></table></div>
              {p.resources.length > 0 && <p className="text-[13px] mb-0 mt-3"><b>Where to look:</b> {p.resources.join(" · ")}</p>}
            </div>
          ))}
          <div className="grid gap-4 grid-cols-1 mob:grid-cols-2">
            <div className="card"><h3>Courses for these gaps</h3><p className="m-0 text-[13px]">GIC courses matched to your lowest domains are on the <Link href="/candidate/courses">Courses page</Link>.</p></div>
            <div className="card"><h3>Milestones</h3>{c.milestones.map((m, i) => <div key={i} className="flex gap-3 py-1.5 border-b border-line last:border-b-0 text-[13px]"><b className="num w-16 shrink-0">Week {m.week}</b><span>{m.goal}</span></div>)}</div>
            <div className="card"><h3>{plan.content.countryNotes ? "Registration and pathway" : "Pathway"}</h3><p className="mt-0 text-[13px]">{c.countryNotes}</p><p className="mb-0"><b>Your next step:</b> {c.nextStep}</p></div>
          </div>
        </div>
      )}
    </>
  );
}
