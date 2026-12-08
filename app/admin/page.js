"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

export default function Members() {
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api("/api/admin/members?q=" + encodeURIComponent(q)).then(setData), 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Members</h1><p>Basic register for Phase 1. The full admin console arrives in Phase 3.</p></div></div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3 mb-4">
        <div className="card kpi"><span className="v num">{data?.stats.members ?? "…"}</span><span className="l">Registered members</span></div>
        <div className="card kpi teal"><span className="v num">{data?.stats.bookings ?? "…"}</span><span className="l">Consultations booked</span></div>
        <div className="card kpi gold"><span className="v num">{data?.stats.consultants ?? "…"}</span><span className="l">Listed consultants</span></div>
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-2.5 justify-between mb-2.5">
          <h3 className="m-0">Member register</h3>
          <input className="input max-w-70" placeholder="Filter by name, email or ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter members" />
        </div>
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Discipline · target</th><th>Raw</th><th>Email verified</th><th>Joined</th></tr></thead>
            <tbody>
              {!data ? <tr><td colSpan={7} className="text-muted">Loading…</td></tr> : data.members.length === 0 ? <tr><td colSpan={7} className="text-muted">No members match.</td></tr> : data.members.map((m) => (
                <tr key={m._id}>
                  <td className="num text-muted">{m.memberId}</td>
                  <td><b>{m.name}</b></td>
                  <td>{m.email}</td>
                  <td>{[m.discipline, m.targetCountry].filter(Boolean).join(" · ")}</td>
                  <td className="num">{m.rawScore ?? "—"}</td>
                  <td><span className={`pill ${m.emailVerified ? "green" : "amber"}`}>{m.emailVerified ? "Yes" : "No"}</span></td>
                  <td className="num">{pkTime(m.createdAt, { dateStyle: "medium" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
