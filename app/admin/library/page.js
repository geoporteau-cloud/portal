"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";

const SECTIONS = ["Technical library", "Professional readiness", "Country information"];
const blank = { title: "", description: "", url: "", section: SECTIONS[0], disciplines: [], countries: [] };

export default function AdminLibrary() {
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api("/api/resources").then(setD).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, []);
  async function run(fn, ok) {
    setMsg({ ok: "", err: "" });
    try { await fn(); await load(); setMsg({ ok, err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
  }
  const save = (e) => { e.preventDefault(); const { id, ...body } = form; run(async () => { await api("/api/admin/resources" + (id ? `/${id}` : ""), { method: id ? "PUT" : "POST", body }); setForm(null); }, "Saved."); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const Ticks = ({ k, options, label }) => <fieldset className="mt-3 border-0 p-0"><legend className="text-[12px] font-semibold">{label} (none ticked means all)</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{options.map((x) => <label key={x} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={form[k].includes(x)} onChange={() => setForm({ ...form, [k]: form[k].includes(x) ? form[k].filter((y) => y !== x) : [...form[k], x] })} /> {x}</label>)}</div></fieldset>;

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Resource library</h1><p>What members see in their library. For country information, link to official sources only.</p></div><button className="btn" onClick={() => setForm(form ? null : blank)}>{form ? "Cancel" : "Add a resource"}</button></div>
      {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="ok">{msg.ok}</p>}
      {d?.starter && <div className="notice mb-4">Members see these built-in links until you add your own. <button className="btn sm ml-2" onClick={() => run(() => api("/api/admin/resources?starter=1", { method: "POST" }), "Added. You can edit them now.")}>Copy them so I can edit</button></div>}
      {form && (
        <form className="card mb-4" onSubmit={save}>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-3">
            <div className="field"><label htmlFor="t">Title</label><input id="t" value={form.title} onChange={set("title")} required /></div>
            <div className="field"><label htmlFor="u">Link</label><input id="u" type="url" value={form.url} onChange={set("url")} placeholder="https://" required /></div>
            <div className="field"><label htmlFor="s">Section</label><select id="s" value={form.section} onChange={set("section")}>{SECTIONS.map((x) => <option key={x}>{x}</option>)}</select></div>
          </div>
          <div className="field mt-3"><label htmlFor="ds">Description</label><textarea id="ds" rows={2} maxLength={600} value={form.description} onChange={set("description")} /></div>
          {Ticks({ k: "disciplines", options: DISCIPLINES, label: "Disciplines" })}
          {Ticks({ k: "countries", options: COUNTRIES, label: "Target countries" })}
          <button className="btn mt-3">Save resource</button>
        </form>
      )}
      <div className="card"><div className="tablewrap"><table className="table">
        <thead><tr><th>Resource</th><th>Section</th><th>For</th><th>Updated</th><th></th></tr></thead>
        <tbody>{!d ? <tr><td colSpan={5} className="text-muted">Loading…</td></tr> : d.resources.map((r) => (
          <tr key={r.id}>
            <td><a href={r.url} target="_blank" rel="noreferrer"><b>{r.title}</b></a><div className="text-muted text-[12px]">{r.description}</div></td><td>{r.section}</td>
            <td className="text-[12px]">{r.countries?.join(", ") || "All countries"} · {r.disciplines?.join(", ") || "All disciplines"}</td><td className="num">{r.updatedAt ? pkTime(r.updatedAt, { dateStyle: "medium" }) : "—"}</td>
            <td>{!d.starter && <span className="flex gap-1.5"><button className="btn ghost sm" onClick={() => setForm({ id: r.id, title: r.title, description: r.description || "", url: r.url, section: r.section, disciplines: r.disciplines || [], countries: r.countries || [] })}>Edit</button><button className="btn danger sm" onClick={() => confirm(`Delete ${r.title}?`) && run(() => api(`/api/admin/resources/${r.id}`, { method: "DELETE" }), "Deleted.")}>Delete</button></span>}</td>
          </tr>
        ))}</tbody>
      </table></div></div>
    </>
  );
}
