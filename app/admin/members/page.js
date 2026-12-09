"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";

const bandPill = { Green: "green", Amber: "amber", Red: "red" };

export default function Members() {
  const [f, setF] = useState({ q: "", discipline: "", country: "", stage: "", band: "", integrity: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page });
    const t = setTimeout(() => api("/api/admin/members?" + qs).then(setData).catch((e) => setErr(e.message)), 250);
    return () => clearTimeout(t);
  }, [f, page]);
  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value }); };
  const opt = (label, list) => (<><option value="">{label}</option>{list.map((x) => <option key={x}>{x}</option>)}</>);

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Members</h1><p>{data ? `${data.total} of ${data.registered} members` : "Loading…"}</p></div>
        <a className="btn ghost" href="/api/admin/export?type=members">Export CSV</a>
      </div>
      <div className="card">
        <div className="grid gap-2.5 grid-cols-2 desk:grid-cols-6 mb-3">
          <input className="input col-span-2" placeholder="Name, email or member ID" value={f.q} onChange={set("q")} aria-label="Search" />
          <select className="input" value={f.discipline} onChange={set("discipline")} aria-label="Discipline">{opt("All disciplines", DISCIPLINES)}</select>
          <select className="input" value={f.country} onChange={set("country")} aria-label="Target country">{opt("All countries", COUNTRIES)}</select>
          <select className="input" value={f.stage} onChange={set("stage")} aria-label="Stage">{opt("All stages", ["Not assessed", "AI assessed", "Verified"])}</select>
          <select className="input" value={f.band} onChange={set("band")} aria-label="Band">{opt("Any band", ["Green", "Amber", "Red"])}</select>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Name</th><th>Discipline · target</th><th>AI</th><th>Verified</th><th>Band</th><th>Docs</th><th>Joined</th></tr></thead>
            <tbody>
              {!data ? <tr><td colSpan={8} className="text-muted">Loading…</td></tr> : data.members.length === 0 ? <tr><td colSpan={8} className="text-muted">No members match.</td></tr> : data.members.map((m) => (
                <tr key={m.id}>
                  <td className="num text-muted">{m.memberId}</td>
                  <td><Link href={`/admin/members/${m.id}`}><b>{m.name}</b></Link><div className="text-muted text-[12px]">{m.email}{!m.emailVerified && " · unverified"}</div></td>
                  <td>{[m.discipline, m.targetCountry].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="num">{m.raw ?? "—"}</td>
                  <td className="num">{m.verified ?? "—"}</td>
                  <td>{m.band ? <span className={`pill ${bandPill[m.band]}`}>{m.band}</span> : "—"}{m.integrity !== "Clear" && <span className="pill red ml-1">{m.integrity}</span>}</td>
                  <td className="num">{m.docs}</td>
                  <td className="num">{pkTime(m.joined, { dateStyle: "medium" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between mt-3">
            <button className="btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-muted text-[13px]">Page {data.page} of {data.pages}</span>
            <button className="btn ghost sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </div>
    </>
  );
}
