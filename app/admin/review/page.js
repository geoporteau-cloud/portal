"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { VERIFY_STATUS_LIST } from "@/lib/options";

const sev = { info: "", review: "amber", serious: "red" };

export default function Review() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/api/admin/review").then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function patch(body) {
    setErr("");
    try { await api("/api/admin/review", { method: "PATCH", body }); await load(); } catch (e) { setErr(e.message); }
  }

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Review queue</h1><p>Documents the AI engine flagged, academic entries waiting for verification, and integrity holds. The AI only raises leads: you decide.</p></div></div>
      {err && <p className="err">{err}</p>}
      {!data ? <p className="text-muted">Loading…</p> : data.items.length === 0 ? <div className="card"><p className="text-muted m-0">Nothing to review right now.</p></div> : (
        <div className="flex flex-col gap-4">
          {data.items.map((m) => (
            <div className="card" key={m.profileId}>
              <div className="flex flex-wrap items-center gap-2.5 justify-between mb-2.5">
                <h3 className="m-0">{m.member.name} <span className="text-muted text-[13px] font-sans">{m.member.memberId}</span></h3>
                <label className="flex items-center gap-2 text-[12px]">Integrity
                  <select className="input w-auto" value={m.integrity} onChange={(e) => patch({ kind: "integrity", profileId: m.profileId, integrity: e.target.value })}>
                    {["Clear", "Hold", "Flagged"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
              </div>
              {m.docs.map((d) => (
                <div key={d.id} className="notice red mb-2.5">
                  <b>{d.label}</b> · <a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer">open file</a> · name match: {d.nameMatch}
                  <p className="my-1.5">{d.summary}</p>
                  <ul className="my-1.5">{d.flags.map((f, i) => <li key={i}><span className={`pill ${sev[f.severity]}`}>{f.severity}</span> {f.text}</li>)}</ul>
                  <div className="flex gap-2">
                    <button className="btn sm" onClick={() => patch({ kind: "document", docId: d.id, status: "Parsed" })}>Cleared after review</button>
                    <button className="btn danger sm" onClick={() => patch({ kind: "document", docId: d.id, status: "Rejected" })}>Reject document</button>
                  </div>
                </div>
              ))}
              <div className="tablewrap">
                <table className="table">
                  <thead><tr><th>Stage</th><th>Institution</th><th>Result</th><th>Verification</th></tr></thead>
                  <tbody>
                    {m.academics.map((a) => (
                      <tr key={a.id}>
                        <td>{a.stage}</td><td>{a.institution}</td><td>{a.result}</td>
                        <td><select className="input w-auto" value={a.status} onChange={(e) => patch({ kind: "academic", profileId: m.profileId, academicId: a.id, status: e.target.value })}>{VERIFY_STATUS_LIST.map((x) => <option key={x}>{x}</option>)}</select></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
