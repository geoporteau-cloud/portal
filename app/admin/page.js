"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import Funnel from "@/components/Funnel";

export default function Overview() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/api/admin/overview").then(setD).catch((e) => setErr(e.message)); }, []);
  if (!d) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  const q = d.queues;

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Overview</h1><p>Where candidates are in the programme, and what needs your attention.</p></div></div>
      <div className="grid gap-4 grid-cols-2 desk:grid-cols-4 mb-4">
        <Link href="/admin/review" className="card kpi gold no-underline text-ink"><span className="v num">{q.flaggedDocs}</span><span className="l">Flagged documents to review</span></Link>
        <Link href="/admin/review" className="card kpi no-underline text-ink"><span className="v num">{q.pendingAcademics}</span><span className="l">Members with entries to verify</span></Link>
        <Link href="/admin/internships" className="card kpi teal no-underline text-ink"><span className="v num">{q.eligible}</span><span className="l">Eligible for internships</span></Link>
        <Link href="/admin/internships" className="card kpi green no-underline text-ink"><span className="v num">{q.openPlacements}</span><span className="l">Placements in progress</span></Link>
      </div>
      <div className="grid gap-4 grid-cols-1 desk:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="card"><h3>Candidate journey</h3><Funnel rows={d.funnel} /></div>
        <div className="flex flex-col gap-4">
          <div className="card">
            <h3>Verified score bands</h3>
            <div className="bands"><div className="band g"><small>Green</small><b>{d.bands.Green}</b></div><div className="band a"><small>Amber</small><b>{d.bands.Amber}</b></div><div className="band r"><small>Red</small><b>{d.bands.Red}</b></div></div>
          </div>
          <div className="card"><h3>Consultants</h3><p className="m-0">{d.consultants.listed} listed of {d.consultants.total} · <Link href="/admin/consultants">Manage panel</Link></p></div>
        </div>
      </div>
      <div className="card mt-4">
        <h3>Recent admin activity</h3>
        {d.recent.length === 0 ? <p className="text-muted m-0">Nothing yet.</p> : (
          <div className="tablewrap"><table className="table"><tbody>
            {d.recent.map((a, i) => <tr key={i}><td className="num whitespace-nowrap text-muted">{pkTime(a.at)}</td><td>{a.admin}</td><td><span className="chip">{a.action}</span></td><td>{a.target} {a.detail && <span className="text-muted">· {a.detail}</span>}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
    </>
  );
}
