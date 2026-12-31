"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { stagePill } from "@/lib/status";
import InternshipConsent from "@/components/InternshipConsent";

const day = (d) => pkTime(d, { dateStyle: "medium" });

export default function Internships() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/api/placement").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  if (!d) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Internships</div><h1>Your internship progress</h1><p>GIC puts members forward to partner institutes. You need a verified score of {d.min} or more, a clear integrity status and your agreement.</p></div></div>
      <div className="flex flex-col gap-4">
        <div className="card">
          <h3>Where you stand</h3>
          {d.qualifies ? <InternshipConsent consent={d.consent} reload={load} /> : <p className="text-muted m-0">Not open to you yet. Finish your AI assessment and your consultant session first.</p>}
          {d.placements.map((p) => (
            <div key={p.id} className="py-3 border-t border-line mt-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{p.institute}</b><span className={`pill ${stagePill(p.stage)}`}>{p.stage}</span></div>
              <div className="text-muted text-[13px]">{[p.role, p.place, p.startDate && `starts ${day(p.startDate)}`].filter(Boolean).join(" · ")}</div>
              <div className="text-[12px] mt-1">{p.steps.map((s) => `${s.stage} ${day(s.at)}`).join(" → ")}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Open roles in your discipline</h3>
          {d.roles.length === 0 ? <p className="text-muted m-0">No open roles right now.</p> : d.roles.map((r) => (
            <div key={r.id} className="py-3 border-b border-line last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.title}</b><span className={`pill ${r.meetsScore ? "green" : ""}`}>{r.meetsScore ? "You meet the score" : `Needs ${r.minScore}`}</span></div>
              <div className="text-muted text-[13px]">{[r.institute, r.location, `${r.positions} position${r.positions === 1 ? "" : "s"}`, r.deadline && `apply by ${day(r.deadline)}`, r.startDate && `starts ${day(r.startDate)}`].filter(Boolean).join(" · ")}</div>
              {r.description && <p className="my-1.5 text-[13px] whitespace-pre-wrap">{r.description}</p>}
              {r.eligibility && <p className="my-1.5 text-[13px]"><b>Eligibility.</b> {r.eligibility}</p>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
