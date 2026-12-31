"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, pkTime } from "@/lib/client";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";
import { bandPill, integrityPill } from "@/lib/status";

const STAGES = [["none", "Not AI assessed"], ["documents", "Uploaded documents"], ["assessed", "AI assessed"], ["booked", "Session booked"], ["verified", "Verified score"], ["plan", "Training plan"], ["placed", "Placed"]];
const KEYS = ["q", "discipline", "country", "stage", "band", "integrity", "from", "to", "duplicates"];

function Members() {
  const sp = useSearchParams();
  const [f, setF] = useState(() => Object.fromEntries(KEYS.map((k) => [k, sp.get(k) || ""])));
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  const active = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  useEffect(() => {
    let live = true; // ignore an answer that arrives after the filters changed again
    const t = setTimeout(() => api("/api/admin/members?" + new URLSearchParams({ ...active, page })).then((d) => { if (live) { setErr(""); setData(d); } }).catch((e) => live && setErr(e.message)), 250);
    return () => { live = false; clearTimeout(t); };
  }, [f, page]);
  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value }); };
  const opt = (label, list) => (<><option value="">{label}</option>{list.map((x) => <option key={x}>{x}</option>)}</>);

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Members</h1><p>{data ? `${data.total} of ${data.registered} members` : "Loading…"}</p></div>
        <a className="btn ghost" href={"/api/admin/export?" + new URLSearchParams({ ...active, type: "members" })}>Export this list (CSV)</a>
      </div>
      <div className="card">
        <div className="grid gap-2.5 grid-cols-2 desk:grid-cols-6 mb-3">
          <input className="input col-span-2" placeholder="Name, email or member ID" value={f.q} onChange={set("q")} aria-label="Search" />
          <select className="input" value={f.discipline} onChange={set("discipline")} aria-label="Discipline">{opt("All disciplines", DISCIPLINES)}</select>
          <select className="input" value={f.country} onChange={set("country")} aria-label="Target country">{opt("All countries", COUNTRIES)}</select>
          <select className="input" value={f.stage} onChange={set("stage")} aria-label="Stage"><option value="">All stages</option>{STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className="input" value={f.band} onChange={set("band")} aria-label="Band">{opt("Any band", ["Green", "Amber", "Red"])}</select>
          <select className="input" value={f.integrity} onChange={set("integrity")} aria-label="Integrity">{opt("Any integrity", ["Clear", "Hold", "Flagged"])}</select>
          <label className="flex items-center gap-1.5 text-[12px]">Joined from <input className="input" type="date" value={f.from} onChange={set("from")} /></label>
          <label className="flex items-center gap-1.5 text-[12px]">to <input className="input" type="date" value={f.to} onChange={set("to")} /></label>
          <label className="flex items-center gap-1.5 text-[12px]"><input type="checkbox" checked={!!f.duplicates} onChange={(e) => { setPage(1); setF({ ...f, duplicates: e.target.checked ? "1" : "" }); }} /> Possible duplicates ({data?.duplicates ?? "…"})</label>
          <button className="btn ghost sm" onClick={() => { setPage(1); setF(Object.fromEntries(KEYS.map((k) => [k, ""]))); }}>Clear filters</button>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Name</th><th>Discipline · target</th><th>Profile</th><th>AI</th><th>Verified</th><th>Band</th><th>Docs</th><th>Joined</th></tr></thead>
            <tbody>
              {!data ? <tr><td colSpan={9} className="text-muted">Loading…</td></tr> : data.members.length === 0 ? <tr><td colSpan={9} className="text-muted">No members match.</td></tr> : data.members.map((m) => (
                <tr key={m.id}>
                  <td className="num text-muted">{m.memberId}</td>
                  <td><Link href={`/admin/members/${m.id}`}><b>{m.name}</b></Link><div className="text-muted text-[12px]">{m.email}{!m.emailVerified && " · email not verified"}{m.duplicate && <span className="pill amber ml-1">Possible duplicate</span>}</div></td>
                  <td>{[m.discipline, m.targetCountry].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="num">{m.completeness}%</td>
                  <td className="num">{m.raw ?? "—"}</td>
                  <td className="num">{m.verified ?? "—"}</td>
                  <td>{m.band ? <span className={`pill ${bandPill(m.band)}`}>{m.band}</span> : "—"}{m.integrity !== "Clear" && <span className={`pill ${integrityPill(m.integrity)} ml-1`}>{m.integrity}</span>}</td>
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

export default function Page() {
  return <Suspense><Members /></Suspense>;
}
