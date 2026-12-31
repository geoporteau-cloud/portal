"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

export default function Activity() {
  const [f, setF] = useState({ admin: "", module: "", action: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const active = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  useEffect(() => {
    let live = true;
    api("/api/admin/activity?" + new URLSearchParams({ ...active, page })).then((r) => { if (live) { setErr(""); setD(r); } }).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [f, page]);
  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value, ...(k === "module" ? { action: "" } : {}) }); };
  const Pick = ({ k, label, list }) => <div className="field"><label htmlFor={k}>{label}</label><select id={k} value={f[k]} onChange={set(k)}><option value="">All</option>{list.map((x) => <option key={x}>{x}</option>)}</select></div>;
  if (!d) return <p className={err ? "err" : "text-muted"}>{err || "Loading…"}</p>;
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Activity log</h1><p>{d.total} admin action{d.total === 1 ? "" : "s"}. Entries can&apos;t be edited here.</p></div><a className="btn ghost" href={"/api/admin/export?" + new URLSearchParams({ ...active, type: "activity" })}>Export this list (CSV)</a></div>
      <div className="card mb-4 grid gap-3 grid-cols-1 mob:grid-cols-2 desk:grid-cols-5">
        {Pick({ k: "admin", label: "Administrator", list: d.admins })}
        {Pick({ k: "module", label: "Module", list: d.modules })}
        {Pick({ k: "action", label: "Action", list: d.actions.filter((a) => !f.module || a.startsWith(f.module + ".")) })}
        <div className="field"><label htmlFor="from">From</label><input id="from" type="date" value={f.from} onChange={set("from")} /></div>
        <div className="field"><label htmlFor="to">To</label><input id="to" type="date" value={f.to} onChange={set("to")} /></div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="card">
        <div className="tablewrap"><table className="table"><thead><tr><th>When (PKT)</th><th>Administrator</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>
          {d.log.length === 0 ? <tr><td colSpan={5} className="text-muted">Nothing matches.</td></tr> : d.log.map((a) => <tr key={a.id}><td className="num whitespace-nowrap text-muted">{pkTime(a.at)}</td><td>{a.admin}</td><td><span className="chip">{a.action}</span></td><td>{a.target}</td><td>{a.detail}</td></tr>)}
        </tbody></table></div>
        {d.pages > 1 && <div className="flex items-center justify-between mt-3"><button className="btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="text-muted text-[13px]">Page {d.page} of {d.pages}</span><button className="btn ghost sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
      </div>
    </>
  );
}
