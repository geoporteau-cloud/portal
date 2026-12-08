"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, pkTime, zoneTime, initials } from "@/lib/client";
import { COUNTRIES } from "@/lib/options";

const DISC = ["Any", "Civil", "Structural", "Geotechnical", "Transport", "Software"];

export default function Find() {
  const router = useRouter();
  const [f, setF] = useState({ country: "All countries", discipline: "Any", minutes: "60", within: "30" });
  const [list, setList] = useState(null);
  const [pick, setPick] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/profile").then((d) => d.profile?.targetCountry && setF((x) => ({ ...x, country: d.profile.targetCountry }))).catch(() => {});
  }, []);
  useEffect(() => {
    setList(null);
    api("/api/consultants?" + new URLSearchParams(f)).then((d) => setList(d.consultants)).catch((e) => { setList([]); setErr(e.message); });
  }, [f]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function confirm() {
    setBusy(true);
    setErr("");
    try {
      await api("/api/bookings", { method: "POST", body: { consultantId: pick.c.id, slotId: pick.slot.id } });
      router.push("/candidate/sessions?booked=1");
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Find a consultant</div><h1>Practising experts in your target country</h1><p>Shortlisted by discipline and country. Fee and availability shown before you book.</p></div></div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="grid g4">
          <div className="field"><label htmlFor="c">Country</label><select id="c" value={f.country} onChange={set("country")}><option>All countries</option>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="d">Discipline</label><select id="d" value={f.discipline} onChange={set("discipline")}>{DISC.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="m">Session</label><select id="m" value={f.minutes} onChange={set("minutes")}><option value="60">60 min</option><option value="30">30 min</option></select></div>
          <div className="field"><label htmlFor="w">Availability</label><select id="w" value={f.within} onChange={set("within")}><option value="7">This week</option><option value="30">Next 30 days</option></select></div>
        </div>
      </div>
      <div className="card">
        {list === null ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted" style={{ margin: 0 }}>No consultants with open slots match these filters. Try another country or a longer period.</p> : list.map((c, i) => (
          <div className="ccard" key={c.id}>
            <div className={`avatar ${["", "t", "b", "g"][i % 4]}`}>{initials(c.name)}</div>
            <div>
              <div className="nm">{c.title ? c.title + " " : ""}{c.name}</div>
              <div className="meta">{[c.credential, c.city, c.discipline, c.years ? `${c.years} yrs` : null, c.rating ? `${c.rating} ★` : null].filter(Boolean).join(" · ")}</div>
              {c.bio && <div className="meta" style={{ marginTop: 4 }}>{c.bio}</div>}
            </div>
            <div className="fee">
              <b className="num">USD {c.fee}</b>{c.minutes} min · times in PKT
              <div className="slots">
                {c.slots.map((s) => (
                  <button key={s.id} onClick={() => { setErr(""); setPick({ c, slot: s }); }}>{pkTime(s.start, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {pick && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mt" onClick={(e) => e.target === e.currentTarget && !busy && setPick(null)}>
          <div className="box">
            <div className="eyebrow">Book a session</div>
            <h3 id="mt">{pick.c.name} · {pick.c.city}</h3>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              {pick.c.minutes}-minute assessment · USD {pick.c.fee}<br />
              {pkTime(pick.slot.start, { dateStyle: "full", timeStyle: "short" })} PKT ({zoneTime(pick.slot.start, pick.c.timeZone)} consultant time)
            </p>
            <div className="notice" style={{ marginBottom: 12, fontSize: 12 }}>Both of you receive the AI profile pack 48 hours before. Your band and development plan are released within 72 hours after the session.</div>
            {err && <p className="err">{err}</p>}
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn ghost" onClick={() => setPick(null)} disabled={busy}>Cancel</button>
              <button className="btn gold" onClick={confirm} disabled={busy}>{busy ? "Booking…" : `Confirm booking · USD ${pick.c.fee}`}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
