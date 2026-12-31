"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { api, pkTime } from "@/lib/client";
import { ZONES } from "@/lib/time";
import { COUNTRIES, CONSULTANT_STATUSES } from "@/lib/options";

const statusPill = { Calibrated: "green", Watch: "amber", Recalibrate: "red", Verifying: "blue" };
const blank = { name: "", email: "", title: "", credential: "", city: "", country: COUNTRIES[0], timeZone: "Australia/Melbourne", discipline: "", years: 0, fee60: 100, fee30: 50 };

export default function Panel() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api("/api/admin/consultants").then(setData).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, []);

  async function patch(id, body, ok = "Saved.") {
    setMsg({ ok: "", err: "" });
    try { await api(`/api/admin/consultants/${id}`, { method: "PATCH", body }); await load(); setMsg({ ok, err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
  }
  async function add(e) {
    e.preventDefault();
    setMsg({ ok: "", err: "" });
    try { await api("/api/admin/consultants", { method: "POST", body: form }); setForm(null); await load(); setMsg({ ok: "Consultant added. An email with a link to set their password has been sent.", err: "" }); } catch (x) { setMsg({ ok: "", err: x.message }); }
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">GIC administration</div><h1>Consultant panel</h1><p>Add consultants, set their status and fees, and watch how their scores compare with the AI.</p></div>
        <button className="btn" onClick={() => setForm(form ? null : blank)}>{form ? "Cancel" : "Add a consultant"}</button>
      </div>
      {msg.err && <p className="err">{msg.err}</p>}
      {msg.ok && <p className="ok">{msg.ok}</p>}
      {form && (
        <form className="card mb-4" onSubmit={add}>
          <h3>New consultant</h3>
          <div className="grid gap-3 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3">
            <div className="field"><label htmlFor="n">Full name</label><input id="n" value={form.name} onChange={set("name")} required /></div>
            <div className="field"><label htmlFor="e">Email</label><input id="e" type="email" value={form.email} onChange={set("email")} required /></div>
            <div className="field"><label htmlFor="d">Discipline</label><input id="d" value={form.discipline} onChange={set("discipline")} required /></div>
            <div className="field"><label htmlFor="t">Title</label><input id="t" value={form.title} onChange={set("title")} placeholder="Dr" /></div>
            <div className="field"><label htmlFor="c">Credential</label><input id="c" value={form.credential} onChange={set("credential")} placeholder="CPEng" /></div>
            <div className="field"><label htmlFor="y">Years of experience</label><input id="y" type="number" min="0" value={form.years} onChange={set("years")} /></div>
            <div className="field"><label htmlFor="ci">City</label><input id="ci" value={form.city} onChange={set("city")} /></div>
            <div className="field"><label htmlFor="co">Country</label><select id="co" value={form.country} onChange={set("country")}>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label htmlFor="z">Time zone</label><select id="z" value={form.timeZone} onChange={set("timeZone")}>{ZONES.map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label htmlFor="f6">Fee, 60 min (USD)</label><input id="f6" type="number" min="0" value={form.fee60} onChange={set("fee60")} /></div>
            <div className="field"><label htmlFor="f3">Fee, 30 min (USD)</label><input id="f3" type="number" min="0" value={form.fee30} onChange={set("fee30")} /></div>
          </div>
          <p className="text-muted text-[12px]">They get an email to set a password. They start as Verifying and hidden from candidates until you calibrate and list them.</p>
          <button className="btn">Create and send invite</button>
        </form>
      )}
      <div className="card">
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>Consultant</th><th>Status</th><th>Listed</th><th>Fees (60 / 30)</th><th>Open slots</th><th>Upcoming</th><th>Scorecards</th><th title="Average of the consultant's score minus the AI score, in points out of 100">Gap vs AI</th><th></th></tr></thead>
            <tbody>
              {!data ? <tr><td colSpan={9} className="text-muted">Loading…</td></tr> : data.consultants.length === 0 ? <tr><td colSpan={9} className="text-muted">No consultants yet.</td></tr> : data.consultants.map((c) => (
                <Fragment key={c.id}>
                <tr>
                  <td><b>{c.title} {c.name}</b>{c.credential && `, ${c.credential}`}<div className="text-muted text-[12px]">{[c.discipline, c.city, c.country].filter(Boolean).join(" · ")} · {c.email}</div></td>
                  <td><select className="input w-auto" value={c.status} onChange={(e) => patch(c.id, { status: e.target.value })} aria-label={`Status for ${c.name}`}>{CONSULTANT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td><input type="checkbox" checked={c.listed} onChange={(e) => patch(c.id, { listed: e.target.checked })} aria-label={`Listed: ${c.name}`} /></td>
                  <td className="num whitespace-nowrap">
                    <input className="input w-16 inline-block" type="number" defaultValue={c.fee60} onBlur={(e) => Number(e.target.value) !== c.fee60 && patch(c.id, { fee60: Number(e.target.value) })} aria-label="Fee 60" /> / <input className="input w-16 inline-block" type="number" defaultValue={c.fee30} onBlur={(e) => Number(e.target.value) !== c.fee30 && patch(c.id, { fee30: Number(e.target.value) })} aria-label="Fee 30" />
                  </td>
                  <td className="num">{c.openSlots}{c.nextSlot && <div className="text-muted text-[12px]">next {pkTime(c.nextSlot, { day: "numeric", month: "short" })}</div>}</td>
                  <td className="num">{c.upcoming}</td>
                  <td className="num">{c.scorecards}{c.avgScore != null && <span className="text-muted"> · avg {c.avgScore}</span>}{c.due > 0 && <div><span className="pill amber">{c.due} due</span></div>}</td>
                  <td className="num">{c.gapVsAI == null ? "—" : <span className={`pill ${c.suggestReview ? "amber" : ""}`}>{c.gapVsAI > 0 ? "+" : ""}{c.gapVsAI}</span>}{c.suggestReview && <div className="text-[11px] text-amber">Consider recalibrating</div>}{c.pairs.length > 0 && <div><button className="btn ghost sm mt-1" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? "Hide" : "Compare"}</button></div>}</td>
                  <td><button className="btn ghost sm" onClick={() => patch(c.id, { resendInvite: true }, "Invite sent again.")}>Resend invite</button></td>
                </tr>
                {open === c.id && <tr><td colSpan={9} className="bg-soft text-[13px]">{c.pairs.map((x, i) => <div key={i} className="py-0.5"><Link href={`/admin/members/${x.id}`}>{x.name}</Link>: AI {x.ai}, consultant {x.consultant}, gap <b>{x.gap > 0 ? "+" : ""}{x.gap}</b></div>)}</td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted text-[12px] mb-0 mt-3">Gap vs AI is the average of (consultant score − AI score) over their scorecards. A large, steady gap (more than {data?.warnAt ?? 12} points over at least 3 candidates) suggests the consultant scores harder or easier than the standard. A Verifying consultant can't be listed.</p>
        <p className="text-muted text-[12px] mb-0"><b>How a large gap is reviewed.</b> 1. Open Compare and read the scorecards with the biggest gaps. 2. Set the status to Watch while you check. 3. If the consultant is off the standard, set Recalibrate, go through the rubric with them and take them off the list if needed. 4. Set Calibrated again when it is resolved. Every status change is in the activity log. Scores already released are not changed.</p>
      </div>
    </>
  );
}
