"use client";

import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

/* Convert a wall-clock time in a given IANA zone to a UTC ISO string. */
function zonedToUtc(dateStr, timeStr, tz) {
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(guess)
      .map((p) => [p.type, p.value])
  );
  const asIfUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess.getTime() - (asIfUtc - guess.getTime())).toISOString();
}

export default function Availability() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ date: "", time: "18:00", minutes: "60" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/api/consultant/slots").then(setData);
  useEffect(() => { load(); }, []);
  const tz = data?.timeZone || "Australia/Melbourne";

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/consultant/slots", { method: "POST", body: { start: zonedToUtc(form.date, form.time, tz), minutes: Number(form.minutes) } });
      load();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    try { await api(`/api/consultant/slots?id=${id}`, { method: "DELETE" }); load(); } catch (e) { setErr(e.message); }
  }
  const local = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(d));

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Availability</div><h1>Your open slots</h1><p>Enter times in your own time zone ({tz}). Candidates see them in Pakistan time.</p></div></div>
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
                  <td>{!s.booked && <button className="btn danger sm" onClick={() => remove(s._id)}>Remove</button>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <form className="card flex flex-col gap-3" onSubmit={add}>
          <h3 className="m-0">Add a slot</h3>
          <div className="field"><label htmlFor="d">Date</label><input id="d" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="field"><label htmlFor="t">Start time</label><input id="t" type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
          <div className="field"><label htmlFor="m">Length</label><select id="m" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })}><option value="60">60 minutes</option><option value="30">30 minutes</option></select></div>
          {err && <p className="err">{err}</p>}
          <button className="btn" disabled={busy}>{busy ? "Adding…" : "Add slot"}</button>
        </form>
      </div>
    </>
  );
}
