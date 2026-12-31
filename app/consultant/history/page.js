"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { inZone } from "@/lib/time";
import { payPill } from "@/lib/status";
import { useMe } from "@/components/AppShell";

export default function HistoryPage() {
  const tz = useMe()?.timeZone;
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/api/consultant/history").then(setD).catch((e) => setErr(e.message)); }, []);
  if (!d) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">History &amp; payments</div><h1>Completed consultations</h1><p>Your scorecards, member feedback and payments. GIC records payments.</p></div></div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-3 mb-4">
        <div className="card kpi"><span className="v num">{d.sessions.length}</span><span className="l">Completed sessions</span></div>
        <div className="card kpi green"><span className="v num">USD {d.totals.paid}</span><span className="l">Paid to you</span></div>
        <div className="card kpi gold"><span className="v num">USD {d.totals.pending}</span><span className="l">Payment pending</span></div>
      </div>
      <div className="card">
        {d.sessions.length === 0 ? <p className="text-muted m-0">No completed sessions yet.</p> : d.sessions.map((s) => (
          <div key={s.id} className="py-3 border-b border-line last:border-b-0 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span><b>{s.name}</b> · {s.memberId} · {inZone(s.start, tz)} · {s.minutes} min</span>
              <span className="flex items-center gap-2"><span className="num">USD {s.fee}</span><span className={`pill ${payPill(s.payout)}`}>{s.payout}</span><Link className="btn ghost sm" href={`/consultant/scorecard/${s.id}`}>Scorecard</Link></span>
            </div>
            {s.paidAt && s.payout === "Paid" && <div className="text-muted text-[12px]">Paid {inZone(s.paidAt, tz)}{s.payoutRef && ` · ${s.payoutRef}`}</div>}
            {s.total != null && <div className="mt-1"><b>Your score: {s.total} / 100.</b> {s.gaps}</div>}
            {s.recommendations && <div><b>You recommended:</b> {s.recommendations}</div>}
            <div className="text-muted">{s.feedback ? `Member feedback: ${s.feedback.rating} of 5${s.feedback.comment ? `. ${s.feedback.comment}` : ""}` : "No member feedback yet."}</div>
          </div>
        ))}
      </div>
    </>
  );
}
