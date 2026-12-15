"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";

export default function Courses() {
  const [f, setF] = useState({ category: "All categories", field: "All fields", level: "All levels" });
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    setD((x) => (x ? { ...x, courses: null } : x));
    api("/api/courses?" + new URLSearchParams(f)).then(setD).catch((e) => setErr(e.message));
  }, [f]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const opts = d?.options || { category: [], field: [], level: [] };

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Courses</div><h1>GIC course catalogue</h1><p>Proposed curriculum. Filter by category, field or level.</p></div></div>
      <div className="card mb-4">
        <div className="grid gap-4 grid-cols-1 mob:grid-cols-3">
          <div className="field"><label htmlFor="cat">Category</label><select id="cat" value={f.category} onChange={set("category")}><option>All categories</option>{opts.category.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="fld">Field</label><select id="fld" value={f.field} onChange={set("field")}><option>All fields</option>{opts.field.filter((x) => x !== "All fields").map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="lvl">Level</label><select id="lvl" value={f.level} onChange={set("level")}><option>All levels</option>{opts.level.map((x) => <option key={x}>{x}</option>)}</select></div>
        </div>
      </div>
      {err && <div className="notice red mb-4">{err}</div>}
      <div className="card">
        {!d?.courses ? <p className="text-muted">Loading…</p> : d.courses.length === 0 ? <p className="text-muted m-0">No courses match these filters.</p> : (
          <>
            <p className="text-muted mt-0">{d.courses.length} course{d.courses.length === 1 ? "" : "s"}</p>
            {d.courses.map((c) => (
              <div className="ccard" key={c.courseId}>
                <div>
                  <div className="eyebrow">{c.category} · {c.field}{c.topic ? ` · ${c.topic}` : ""}</div>
                  <div className="nm">{c.title}</div>
                  <div className="meta">{[c.level, `${c.sessions} × ${c.sessionMinutes} min`, `${c.weeks} weeks`, `${c.totalHours} hours`, c.mode, c.targetMarket !== "All" ? c.targetMarket : null, c.certificate ? "Certificate" : null].filter(Boolean).join(" · ")}</div>
                  <div className="meta mt-1">{c.syllabus}</div>
                </div>
                <div className="fee"><b>USD {c.feeUsd}</b><span className="pill">{c.status}</span></div>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
