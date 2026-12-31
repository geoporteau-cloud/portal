"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";

function Enrolments() {
  const [status, setStatus] = useState(useSearchParams().get("status") || "");
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api("/api/admin/enrolments" + (status ? `?status=${encodeURIComponent(status)}` : "")).then(setD).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, [status]);
  async function patch(id, body) {
    setMsg({ ok: "", err: "" });
    try { await api(`/api/admin/enrolments/${id}`, { method: "PATCH", body }); setMsg({ ok: "Saved. The member has been told.", err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
    load();
  }
  const total = d ? Object.values(d.counts).reduce((a, b) => a + b, 0) : "";
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Course enrolments</h1><p>Confirm places and record sessions attended. The member&apos;s progress follows from this.</p></div><a className="btn ghost" href="/api/admin/export?type=courses">Export CSV</a></div>
      <div className="flex flex-wrap gap-2 mb-4">{["", ...(d?.statuses || [])].map((s) => <button key={s} className={`btn sm ${status === s ? "" : "ghost"}`} aria-pressed={status === s} onClick={() => setStatus(s)}>{s || "All"} <span className="num opacity-70">{s ? d.counts[s] || 0 : total}</span></button>)}</div>
      {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="ok">{msg.ok}</p>}
      <div className="card"><div className="tablewrap"><table className="table">
        <thead><tr><th>Member</th><th>Course</th><th>Fee</th><th>Status</th><th>Sessions done</th><th>Progress</th></tr></thead>
        <tbody>
          {!d ? <tr><td colSpan={6} className="text-muted">Loading…</td></tr> : d.enrolments.length === 0 ? <tr><td colSpan={6} className="text-muted">No enrolments here.</td></tr> : d.enrolments.map((e) => (
            <tr key={e.id}>
              <td><Link href={`/admin/members/${e.user.id}`}>{e.user.name}</Link><div className="text-muted text-[12px]">{e.user.memberId}</div></td>
              <td>{e.course.title}<div className="text-muted text-[12px]">{e.course.code}</div></td>
              <td className="num whitespace-nowrap">USD {e.course.fee ?? "—"}</td>
              <td><select className="input !w-auto" value={e.status} onChange={(x) => patch(e.id, { status: x.target.value })} aria-label={`Status of ${e.user.name}`}>{d.statuses.map((s) => <option key={s}>{s}</option>)}</select></td>
              <td className="whitespace-nowrap"><input key={e.sessionsDone} className="input !w-20" type="number" min="0" max={e.course.sessions || undefined} defaultValue={e.sessionsDone} onBlur={(x) => x.target.value !== "" && Number(x.target.value) !== e.sessionsDone && patch(e.id, { sessionsDone: Number(x.target.value) })} aria-label={`Sessions done by ${e.user.name}`} /> of {e.course.sessions ?? "?"}</td>
              <td className="num">{e.progress}%</td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
    </>
  );
}
export default function Page() {
  return <Suspense><Enrolments /></Suspense>;
}
