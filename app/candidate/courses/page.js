"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { enrolPill } from "@/lib/status";

const details = (c) => [c.level, c.sessions && `${c.sessions} × ${c.sessionMinutes} min`, c.weeks && `${c.weeks} weeks`, c.totalHours && `${c.totalHours} hours`, c.mode, c.targetMarket && c.targetMarket !== "All" ? c.targetMarket : null, c.certificate ? "Certificate" : null].filter(Boolean).join(" · ");

export default function Courses() {
  const [f, setF] = useState({ category: "All categories", field: "All fields", level: "All levels" });
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [busy, setBusy] = useState("");

  const load = () => api("/api/courses?" + new URLSearchParams(f)).then(setD).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, [f]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function act(courseId, action) {
    if (action === "leave" && !confirm("Leave this course?")) return;
    setBusy(courseId); setMsg({ ok: "", err: "" });
    try {
      await api("/api/enrolments", { method: "POST", body: { courseId, action } });
      await load();
      setMsg({ ok: action === "join" ? "Request sent. GIC will confirm your place, the dates and the fee." : "You have left the course.", err: "" });
    } catch (e) { setMsg({ ok: "", err: e.message }); } finally { setBusy(""); }
  }
  if (!d) return <p className={msg.err ? "err" : "text-muted"}>{msg.err || "Loading…"}</p>;
  const mine = Object.fromEntries(d.enrolments.map((e) => [e.course, e]));

  const Course = ({ c, reason }) => {
    const e = mine[c._id];
    return (
      <div className="ccard !grid-cols-1 mob:!grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <div className="eyebrow">{c.category} · {c.field}{c.topic ? ` · ${c.topic}` : ""}</div>
          <div className="nm">{c.title} {reason && <span className="pill amber">Gap: {reason}</span>}</div>
          <div className="meta">{details(c)}</div>
          {c.syllabus && <div className="meta mt-1"><b>What you learn.</b> {c.syllabus}</div>}
          {c.prerequisites && <div className="meta mt-1"><b>Before you join.</b> {c.prerequisites}</div>}
        </div>
        <div className="fee"><b>USD {c.feeUsd}</b>
          {e && e.status !== "Withdrawn" ? <span className={`pill ${enrolPill(e.status)}`}>{e.status}</span> : <button className="btn sm" disabled={busy === c._id} onClick={() => act(c._id, "join")}>Ask to enrol</button>}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Courses</div><h1>GIC courses</h1><p>Proposed curriculum. Ask for a place and GIC confirms the dates with you.</p></div></div>
      {msg.err && <p className="err">{msg.err}</p>}
      {msg.ok && <div className="notice green mb-4">{msg.ok}</div>}
      <div className="flex flex-col gap-4">
        {d.enrolments.length > 0 && (
          <div className="card">
            <h3>My courses</h3>
            {d.enrolments.map((e) => (
              <div key={e.course} className="py-2.5 border-b border-line last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{e.title}</b><span className="flex items-center gap-2"><span className={`pill ${enrolPill(e.status)}`}>{e.status}</span>{["Requested", "Enrolled", "In progress"].includes(e.status) && <button className="btn danger sm" disabled={busy === e.course} onClick={() => act(e.course, "leave")}>Leave</button>}</span></div>
                <div className="flex items-center gap-3 mt-1.5 text-[12px] text-muted"><div className="bar flex-1" role="progressbar" aria-valuenow={e.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress in ${e.title}`}><i style={{ width: `${e.progress}%` }} /></div><span className="num">{e.completedAt ? `Completed ${pkTime(e.completedAt, { dateStyle: "medium" })}` : `${e.sessionsDone} of ${e.sessions ?? "?"} sessions`}</span></div>
              </div>
            ))}
          </div>
        )}
        <div className="card">
          <h3>Recommended for your skill gaps</h3>
          {d.advice && <div className="notice mb-3"><b>Your consultant recommends:</b> {d.advice}</div>}
          {!d.scored ? <p className="text-muted m-0">Suggestions appear after your <Link href="/candidate/assessment">assessment</Link>.</p> : d.recommended.length === 0 ? <p className="text-muted m-0">None of your scored domains is below 4 of 5.</p> : d.recommended.map((r) => <Course key={r.course._id} c={r.course} reason={r.reason} />)}
        </div>
        <div className="card">
          <h3>Full catalogue</h3>
          <div className="grid gap-4 grid-cols-1 mob:grid-cols-3 mb-2">
            <div className="field"><label htmlFor="cat">Category</label><select id="cat" value={f.category} onChange={set("category")}><option>All categories</option>{d.options.category.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label htmlFor="fld">Field</label><select id="fld" value={f.field} onChange={set("field")}><option>All fields</option>{d.options.field.filter((x) => x !== "All fields").map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label htmlFor="lvl">Level</label><select id="lvl" value={f.level} onChange={set("level")}><option>All levels</option>{d.options.level.map((x) => <option key={x}>{x}</option>)}</select></div>
          </div>
          <p className="text-muted">{d.courses.length} course{d.courses.length === 1 ? "" : "s"}</p>
          {d.courses.map((c) => <Course key={c._id} c={c} />)}
        </div>
      </div>
    </>
  );
}
