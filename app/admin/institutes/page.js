"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { DISCIPLINES } from "@/lib/options";

const TYPES = ["University", "Training institute", "Employer", "Other"];
const blank = { name: "", type: "Employer", city: "", country: "", disciplines: [], contactName: "", contactEmail: "", contactPhone: "", notes: "", active: true };

export default function Institutes() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null); // { id?, ...fields }
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api("/api/admin/institutes").then((r) => setList(r.institutes)).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleDisc = (d) => setForm({ ...form, disciplines: form.disciplines.includes(d) ? form.disciplines.filter((x) => x !== d) : [...form.disciplines, d] });

  async function save(e) {
    e.preventDefault();
    setMsg({ ok: "", err: "" });
    const { id, ...body } = form;
    try {
      await api(id ? `/api/admin/institutes/${id}` : "/api/admin/institutes", { method: id ? "PUT" : "POST", body });
      setForm(null); await load(); setMsg({ ok: "Saved.", err: "" });
    } catch (x) { setMsg({ ok: "", err: x.message }); }
  }
  async function remove(i) {
    if (!confirm(`Delete ${i.name}?`)) return;
    setMsg({ ok: "", err: "" });
    try { await api(`/api/admin/institutes/${i.id}`, { method: "DELETE" }); await load(); } catch (x) { setMsg({ ok: "", err: x.message }); }
  }

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Institutes</h1><p>Partner universities, training institutes and employers that host internships.</p></div>
        <button className="btn" onClick={() => setForm(form ? null : blank)}>{form ? "Cancel" : "Add an institute"}</button>
      </div>
      {msg.err && <p className="err">{msg.err}</p>}
      {msg.ok && <p className="ok">{msg.ok}</p>}
      {form && (
        <form className="card mb-4" onSubmit={save}>
          <h3>{form.id ? "Edit institute" : "New institute"}</h3>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3">
            <div className="field"><label htmlFor="n">Name</label><input id="n" value={form.name} onChange={set("name")} required /></div>
            <div className="field"><label htmlFor="t">Type</label><select id="t" value={form.type} onChange={set("type")}>{TYPES.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label htmlFor="ci">City</label><input id="ci" value={form.city} onChange={set("city")} /></div>
            <div className="field"><label htmlFor="co">Country</label><input id="co" value={form.country} onChange={set("country")} /></div>
            <div className="field"><label htmlFor="cn">Contact person</label><input id="cn" value={form.contactName} onChange={set("contactName")} /></div>
            <div className="field"><label htmlFor="ce">Contact email</label><input id="ce" type="email" value={form.contactEmail} onChange={set("contactEmail")} /></div>
            <div className="field"><label htmlFor="cp">Contact phone</label><input id="cp" value={form.contactPhone} onChange={set("contactPhone")} /></div>
          </div>
          <div className="field mt-3"><label>Disciplines they take</label>
            <div className="flex flex-wrap gap-x-4 gap-y-1">{DISCIPLINES.map((d) => <label key={d} className="flex items-center gap-1.5 text-[13px] font-normal"><input type="checkbox" checked={form.disciplines.includes(d)} onChange={() => toggleDisc(d)} /> {d}</label>)}</div>
          </div>
          <div className="field mt-3"><label htmlFor="no">Notes (private)</label><textarea id="no" rows={3} maxLength={2000} value={form.notes} onChange={set("notes")} /></div>
          <label className="flex items-center gap-2 mt-3 text-[13px]"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active (can receive new referrals)</label>
          <button className="btn mt-3">Save institute</button>
        </form>
      )}
      <div className="card">
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>Institute</th><th>Type</th><th>Where</th><th>Disciplines</th><th>Contact</th><th>Placed · total</th><th></th></tr></thead>
            <tbody>
              {!list ? <tr><td colSpan={7} className="text-muted">Loading…</td></tr> : list.length === 0 ? <tr><td colSpan={7} className="text-muted">No institutes yet.</td></tr> : list.map((i) => (
                <tr key={i.id} className={i.active ? "" : "opacity-60"}>
                  <td><b>{i.name}</b> {!i.active && <span className="pill">Inactive</span>}</td>
                  <td>{i.type}</td>
                  <td>{[i.city, i.country].filter(Boolean).join(", ") || "—"}</td>
                  <td>{(i.disciplines || []).map((d) => <span key={d} className="chip">{d}</span>)}</td>
                  <td className="text-[12px]">{i.contactName}<div className="text-muted">{i.contactEmail}</div></td>
                  <td className="num">{i.placed} · {i.placements}</td>
                  <td className="whitespace-nowrap"><button className="btn ghost sm mr-1.5" onClick={() => setForm({ ...blank, ...i, disciplines: i.disciplines || [] })}>Edit</button><button className="btn danger sm" onClick={() => remove(i)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
