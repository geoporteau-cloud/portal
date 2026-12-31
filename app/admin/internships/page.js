"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, pkTime } from "@/lib/client";
import { stagePill } from "@/lib/status";
import Modal from "@/components/Modal";

const blank = { candidateId: "", instituteId: "", opportunityId: "", role: "", notes: "" };

function Internships() {
  const sp = useSearchParams();
  const [data, setData] = useState(null);
  const [eligible, setEligible] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [roles, setRoles] = useState([]);
  const [add, setAdd] = useState(sp.get("add") || sp.get("role") ? { ...blank, opportunityId: sp.get("role") || "" } : null);
  const [filter, setFilter] = useState(sp.get("stage") || "");
  const [step, setStep] = useState(null); // { p, stage, note }: a move or an update waiting for its note
  const [open, setOpen] = useState(null); // placement id with details expanded
  const [msg, setMsg] = useState({ ok: "", err: "" });

  const load = () => {
    api("/api/admin/placements" + (filter ? `?stage=${encodeURIComponent(filter)}` : "")).then(setData).catch((e) => setMsg({ ok: "", err: e.message }));
    api("/api/admin/eligible").then(setEligible).catch(() => {});
  };
  useEffect(() => { load(); }, [filter]);
  useEffect(() => { api("/api/admin/institutes").then((r) => setInstitutes(r.institutes.filter((i) => i.active))).catch(() => {}); api("/api/admin/opportunities").then((r) => setRoles(r.opportunities.filter((o) => o.open))).catch(() => {}); }, []);

  async function run(fn, ok) {
    setMsg({ ok: "", err: "" });
    try { await fn(); load(); setMsg({ ok, err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
  }
  const create = (e) => { e.preventDefault(); run(async () => { await api("/api/admin/placements", { method: "POST", body: add }); setAdd(null); }, "Added to the pipeline."); };
  const move = (p, stage) => {
    setStep({ p, stage, note: "" });
  };

  const save = (e) => { e.preventDefault(); const { p, stage, note } = step; setStep(null); run(() => api(`/api/admin/placements/${p.id}`, { method: "PATCH", body: stage ? { stage, note } : { note } }), stage ? `Moved to ${stage}.` : "Update added."); };

  const counts = data ? Object.fromEntries(data.stages.map((s) => [s, data.placements.filter((p) => p.stage === s).length])) : {};
  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Internship pipeline</h1><p>Candidates who are eligible, and where each stands with a partner institute. The candidate is told at each key stage.</p></div>
        <div className="flex gap-2.5"><a className="btn ghost" href="/api/admin/export?type=placements">Export CSV</a><button className="btn" onClick={() => setAdd(add ? null : blank)}>{add ? "Cancel" : "Put a candidate forward"}</button></div>
      </div>
      {msg.err && <p className="err">{msg.err}</p>}
      {msg.ok && <p className="ok">{msg.ok}</p>}

      {add && (
        <form className="card mb-4" onSubmit={create}>
          <h3>Put a candidate forward</h3>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-2">
            <div className="field"><label htmlFor="c">Eligible candidate</label>
              <select id="c" value={add.candidateId} onChange={(e) => setAdd({ ...add, candidateId: e.target.value })} required>
                <option value="">{eligible ? (eligible.candidates.length ? "Choose…" : "No eligible candidates yet") : "Loading…"}</option>
                {eligible?.candidates.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.memberId} · {c.discipline} · {c.verified} ({c.band})</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="o">Open role</label>
              <select id="o" value={add.opportunityId} onChange={(e) => setAdd({ ...add, opportunityId: e.target.value })}>
                <option value="">No listed role</option>
                {roles.map((o) => <option key={o.id} value={o.id}>{o.title} · {o.instituteName} · needs {o.minScore}</option>)}
              </select>
            </div>
            {!add.opportunityId && <><div className="field"><label htmlFor="i">Institute</label>
              <select id="i" value={add.instituteId} onChange={(e) => setAdd({ ...add, instituteId: e.target.value })} required>
                <option value="">{institutes.length ? "Choose…" : "Add an institute first"}</option>
                {institutes.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="r">Role</label><input id="r" value={add.role} onChange={(e) => setAdd({ ...add, role: e.target.value })} placeholder="Graduate civil engineer intern" /></div></>}
            <div className="field"><label htmlFor="n">Private note</label><input id="n" value={add.notes} onChange={(e) => setAdd({ ...add, notes: e.target.value })} /></div>
          </div>
          <p className="text-muted text-[12px]">Eligible means: verified score of {eligible?.min ?? 50} or more, integrity clear, and the candidate agreed to share their profile with partner institutes. <Link href="/admin/institutes">Manage institutes</Link></p>
          <button className="btn">Add to pipeline</button>
        </form>
      )}

      {data && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button className={`btn sm ${filter ? "ghost" : ""}`} onClick={() => setFilter("")}>All</button>
          <button className={`btn sm ${filter === "active" ? "" : "ghost"}`} onClick={() => setFilter("active")}>In progress</button>
          {data.stages.map((s) => <button key={s} className={`btn sm ${filter === s ? "" : "ghost"}`} onClick={() => setFilter(s)}>{s} {filter ? "" : <span className="num opacity-70">{counts[s]}</span>}</button>)}
        </div>
      )}
      <div className="card">
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>Candidate</th><th>Institute · role</th><th>Stage</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {!data ? <tr><td colSpan={5} className="text-muted">Loading…</td></tr> : data.placements.length === 0 ? <tr><td colSpan={5} className="text-muted">Nothing here{filter ? " at this stage" : " yet"}.</td></tr> : data.placements.flatMap((p) => [
                <tr key={p.id}>
                  <td><Link href={`/admin/members/${p.candidate.id}`}><b>{p.candidate.name}</b></Link><div className="text-muted text-[12px]">{p.candidate.memberId} · {p.candidate.discipline} · score {p.candidate.verified ?? "—"}</div></td>
                  <td>{p.institute.name}<div className="text-muted text-[12px]">{p.role}</div></td>
                  <td><select className="input w-auto" value={p.stage} onChange={(e) => move(p, e.target.value)} aria-label={`Stage for ${p.candidate.name}`}>{data.stages.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td className="num">{pkTime(p.updatedAt, { dateStyle: "medium" })}</td>
                  <td><button className="btn ghost sm" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? "Hide" : "History"}</button> <button className="btn ghost sm" onClick={() => setStep({ p, stage: "", note: "" })}>Add update</button></td>
                </tr>,
                open === p.id && (
                  <tr key={p.id + "h"}><td colSpan={5} className="bg-soft">
                    {p.history.map((h, i) => <div key={i} className="text-[13px] py-0.5"><span className={`pill ${stagePill(h.stage)}`}>{h.stage}</span> {pkTime(h.at)} · {h.by}{h.note && ` · ${h.note}`}</div>)}
                    {p.notes && <div className="text-[13px] mt-1.5"><b>Private note:</b> {p.notes}</div>}
                  </td></tr>
                ),
              ])}
            </tbody>
          </table>
        </div>
      </div>
      {step && (
        <Modal eyebrow={step.p.candidate.name} title={step.stage ? `Move to ${step.stage}` : "Add a progress update"} onClose={() => setStep(null)}>
          <form className="flex flex-col gap-3" onSubmit={save}>
            <div className="field"><label htmlFor="sn">{step.stage === "Not placed" ? "Reason (only GIC sees it)" : step.stage ? "Note (optional, only GIC sees it)" : "What happened (only GIC sees it)"}</label><textarea id="sn" rows={3} maxLength={300} required={!step.stage || step.stage === "Not placed"} value={step.note} onChange={(e) => setStep({ ...step, note: e.target.value })} /></div>
            {step.stage && step.stage !== "Shortlisted" && <p className="text-muted text-[12px] m-0">The member gets a notification about this stage.</p>}
            <div className="flex justify-end gap-2.5"><button type="button" className="btn ghost" onClick={() => setStep(null)}>Close</button><button className="btn">Save</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}

export default function Page() {
  return <Suspense><Internships /></Suspense>;
}
