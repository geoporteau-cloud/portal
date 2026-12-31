"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";

export default function Library() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ q: "", discipline: "", country: "" });
  useEffect(() => { api("/api/resources").then((d) => setList(d.resources)).catch((e) => setErr(e.message)); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // A resource with no discipline or country listed is for everyone.
  const has = (values, v) => !v || !values?.length || values.includes(v);
  const q = f.q.trim().toLowerCase();
  const shown = (list || []).filter((r) => has(r.disciplines, f.discipline) && has(r.countries, f.country) && `${r.title} ${r.description}`.toLowerCase().includes(q));
  const sections = [...new Set(shown.map((r) => r.section))];

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Resource library</div><h1>Free to every registered member</h1><p>Country information links only to official sources.</p></div></div>
      <div className="card mb-4 grid gap-4 grid-cols-1 mob:grid-cols-3">
        <div className="field"><label htmlFor="q">Search</label><input id="q" type="search" value={f.q} onChange={set("q")} placeholder="Title or description" /></div>
        <div className="field"><label htmlFor="d">Discipline</label><select id="d" value={f.discipline} onChange={set("discipline")}><option value="">All disciplines</option>{DISCIPLINES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="field"><label htmlFor="c">Target country</label><select id="c" value={f.country} onChange={set("country")}><option value="">All countries</option>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
      </div>
      {err && <p className="err">{err}</p>}
      {!list ? !err && <p className="text-muted">Loading…</p> : shown.length === 0 ? <div className="card"><p className="text-muted m-0">No resources match.</p></div> : (
        <div className="flex flex-col gap-4">
          {sections.map((s) => (
            <div className="card" key={s}>
              <h3>{s}</h3>
              {shown.filter((r) => r.section === s).map((r) => (
                <div key={r.id} className="py-2.5 border-b border-line last:border-b-0 text-[13px]">
                  <a href={r.url} target="_blank" rel="noreferrer"><b>{r.title}</b></a>
                  {r.description && <div>{r.description}</div>}
                  <div className="text-muted text-[12px]">{[r.countries?.join(", ") || "All countries", r.disciplines?.join(", ") || "All disciplines", r.updatedAt && `updated ${pkTime(r.updatedAt, { dateStyle: "medium" })}`].filter(Boolean).join(" · ")}</div>
                </div>
              ))}
              {s === "Country information" && <div className="notice red mt-3 text-[12px]">GIC does not provide immigration advice. We link to official sources only and refer migration questions to registered practitioners.</div>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
