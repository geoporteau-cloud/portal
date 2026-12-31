"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";
import { inZone, utcToZoned, zonedToUtc } from "@/lib/time";

export default function Availability() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ date: "", time: "18:00", minutes: "60", weeks: "1" });
  const [edit, setEdit] = useState(null); // id of the slot being changed
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/api/consultant/slots").then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const tz = data?.timeZone || "Australia/Melbourne";

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const minutes = Number(form.minutes);
      if (edit) {
        await api("/api/consultant/slots", { method: "PUT", body: { id: edit, start: zonedToUtc(form.date, form.time, tz), minutes } });
        setEdit(null);
      } else {
        // Repeats keep the same local time each week, also across a daylight-saving change.
        for (let w = 0; w < Number(form.weeks); w++) {
          const date = new Date(new Date(form.date + "T00:00:00Z").getTime() + w * 7 * 86400000).toISOString().slice(0, 10);
          try { await api("/api/consultant/slots", { method: "POST", body: { start: zonedToUtc(date, form.time, tz), minutes } }); } catch (x) { throw new Error(w ? `${w} added. ${date}: ${x.message}` : x.message); }
        }
      }
    } catch (e2) {
      setErr(e2.message);
    } finally {
      load();
      setBusy(false);
    }
  }
  async function remove(id) {
    try { await api(`/api/consultant/slots?id=${id}`, { method: "DELETE" }); load(); } catch (e) { setErr(e.message); }
  }
  const local = (d) => inZone(d, tz);

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Availability</div><h1>Your open slots</h1><p>Enter times in your own time zone ({tz}). Members see them in their own time zone.</p></div></div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="card">
          <h3>Upcoming slots</h3>
          {!data ? <p className="text-muted">Loading…</p> : data.slots.length === 0 ? <p className="text-muted m-0">No slots yet. Add some so candidates can book you.</p> : (
            <div className="tablewrap"><table className="table">
              <thead><tr><th>Your time</th><th>Pakistan time</th><th>Length</th><th>Status</th><th></th></tr></thead>
              <tbody>{data.slots.map((s) => (
                <tr key={s._id}>
                  <td className="num">{local(s.start)}</td>
                  <td className="num">{pkTime(s.start, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{s.minutes} min</td>
                  <td><span className={`pill ${s.booked ? "green" : ""}`}>{s.booked ? "Booked" : "Open"}</span></td>
                  <td>{s.booked ? <span className="text-muted text-[12px]">Reschedule from your queue</span> : <button className="btn ghost sm mr-1.5" onClick={() => { setErr(""); setEdit(s._id); setForm({ ...form, ...utcToZoned(s.start, tz), minutes: String(s.minutes) }); }}>Edit</button>}{!s.booked && <button className="btn danger sm" onClick={() => remove(s._id)}>Remove</button>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <form className="card flex flex-col gap-3" onSubmit={add}>
          <h3 className="m-0">{edit ? "Change this slot" : "Add a slot"}</h3>
          <div className="field"><label htmlFor="d">Date</label><input id="d" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="field"><label htmlFor="t">Start time</label><input id="t" type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
          <div className="field"><label htmlFor="m">Length</label><select id="m" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })}><option value="60">60 minutes</option><option value="30">30 minutes</option></select></div>
          {!edit && <div className="field"><label htmlFor="w">Repeat</label><select id="w" value={form.weeks} onChange={(e) => setForm({ ...form, weeks: e.target.value })}><option value="1">Once</option>{[2, 4, 8, 12].map((n) => <option key={n} value={n}>Every week for {n} weeks</option>)}</select></div>}
          {err && <p className="err">{err}</p>}
          <button className="btn" disabled={busy}>{busy ? "Saving…" : edit ? "Save change" : "Add slot"}</button>
          {edit && <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Keep as it was</button>}
        </form>
      </div>
    </>
  );
}
