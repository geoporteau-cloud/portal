"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { DISCIPLINES } from "@/lib/options";

const blank = { institute: "", title: "", description: "", eligibility: "", disciplines: [], location: "", minScore: 50, positions: 1, deadline: "", startDate: "", open: true };
const day = (v) => (v ? String(v).slice(0, 10) : "");

export default function Opportunities() {
  const [list, setList] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api("/api/admin/opportunities").then((r) => setList(r.opportunities)).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); api("/api/admin/institutes").then((r) => setInstitutes(r.institutes)).catch(() => {}); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggle = (d) => setForm({ ...form, disciplines: form.disciplines.includes(d) ? form.disciplines.filter((x) => x !== d) : [...form.disciplines, d] });

  async function run(fn, ok) {
    setMsg({ ok: "", err: "" });
    try { await fn(); await load(); setMsg({ ok, err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
  }
  const save = (e) => { e.preventDefault(); const { id, ...body } = form; run(async () => { await api("/api/admin/opportunities" + (id ? `/${id}` : ""), { method: id ? "PUT" : "POST", body }); setForm(null); }, "Saved."); };
  const edit = (o) => setForm({ id: o.id, ...Object.fromEntries(Object.keys(blank).map((k) => [k, o[k] ?? blank[k]])), deadline: day(o.deadline), startDate: day(o.startDate) });

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Internship opportunities</h1><p>Roles offered by partner institutes. Members see open roles in their discipline.</p></div><button className="btn" onClick={() => setForm(form ? null : blank)}>{form ? "Cancel" : "Add a role"}</button></div>
      {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="ok">{msg.ok}</p>}
      {form && (
        <form className="card mb-4" onSubmit={save}>
          <h3>{form.id ? "Edit role" : "New role"}</h3>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3">
            <div className="field"><label htmlFor="t">Role</label><input id="t" value={form.title} onChange={set("title")} required /></div>
            <div className="field"><label htmlFor="i">Institute</label><select id="i" value={form.institute} onChange={set("institute")} required><option value="">{institutes.length ? "Choose…" : "Add an institute first"}</option>{institutes.filter((x) => x.active || x.id === form.institute).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
            <div className="field"><label htmlFor="l">Location</label><input id="l" value={form.location} onChange={set("location")} /></div>
            <div className="field"><label htmlFor="p">Positions</label><input id="p" type="number" min="1" value={form.positions} onChange={set("positions")} required /></div>
            <div className="field"><label htmlFor="m">Minimum verified score</label><input id="m" type="number" min="50" max="100" value={form.minScore} onChange={set("minScore")} required /></div>
            <div className="field"><label htmlFor="d">Deadline</label><input id="d" type="date" value={form.deadline} onChange={set("deadline")} /></div>
            <div className="field"><label htmlFor="s">Start date</label><input id="s" type="date" value={form.startDate} onChange={set("startDate")} /></div>
          </div>
          <fieldset className="mt-3 border-0 p-0"><legend className="text-[12px] font-semibold">Disciplines (none ticked means any)</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{DISCIPLINES.map((x) => <label key={x} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={form.disciplines.includes(x)} onChange={() => toggle(x)} /> {x}</label>)}</div></fieldset>
          <div className="field mt-3"><label htmlFor="ds">Description</label><textarea id="ds" rows={3} maxLength={3000} value={form.description} onChange={set("description")} /></div>
          <div className="field mt-3"><label htmlFor="el">Eligibility requirements</label><textarea id="el" rows={2} maxLength={1500} value={form.eligibility} onChange={set("eligibility")} /></div>
          <label className="flex items-center gap-2 mt-3 text-[13px]"><input type="checkbox" checked={form.open} onChange={(e) => setForm({ ...form, open: e.target.checked })} /> Open (members can see it)</label>
          <button className="btn mt-3">Save role</button>
        </form>
      )}
      <div className="card"><div className="tablewrap"><table className="table">
        <thead><tr><th>Role</th><th>Disciplines</th><th>Min. score</th><th>Deadline</th><th>Filled</th><th>Candidates</th><th></th></tr></thead>
        <tbody>
          {!list ? <tr><td colSpan={7} className="text-muted">Loading…</td></tr> : list.length === 0 ? <tr><td colSpan={7} className="text-muted">No roles yet.</td></tr> : list.map((o) => {
            const past = o.deadline && day(o.deadline) < new Date().toISOString().slice(0, 10);
            return (
              <tr key={o.id} className={o.open && !past ? "" : "opacity-60"}>
                <td><b>{o.title}</b> {!o.open ? <span className="pill">Closed</span> : past && <span className="pill amber">Deadline passed</span>}<div className="text-muted text-[12px]">{[o.instituteName, o.location].filter(Boolean).join(" · ")}</div></td>
                <td>{o.disciplines?.join(", ") || "Any"}</td><td className="num">{o.minScore}</td>
                <td className="num">{o.deadline ? pkTime(o.deadline, { dateStyle: "medium" }) : "—"}</td><td className="num">{o.placed} of {o.positions}</td><td className="num">{o.candidates}</td>
                <td><span className="flex flex-wrap gap-1.5">{o.open && !past && <Link className="btn sm" href={`/admin/internships?role=${o.id}`}>Put forward</Link>}<button className="btn ghost sm" onClick={() => edit(o)}>Edit</button><button className="btn danger sm" onClick={() => confirm(`Delete ${o.title}?`) && run(() => api(`/api/admin/opportunities/${o.id}`, { method: "DELETE" }), "Deleted.")}>Delete</button></span></td>
              </tr>
            );
          })}
        </tbody>
      </table></div></div>
    </>
  );
}
