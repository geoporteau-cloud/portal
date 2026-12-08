"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { COUNTRIES } from "@/lib/options";

const ZONES = ["Australia/Melbourne", "Australia/Sydney", "Australia/Perth", "Australia/Brisbane", "Pacific/Auckland", "Europe/London", "America/Toronto", "America/Edmonton", "America/New_York", "America/Los_Angeles", "Asia/Dubai"];

export default function ConsultantProfilePage() {
  const [form, setForm] = useState(null);
  const [fees, setFees] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });

  useEffect(() => {
    api("/api/consultant/profile").then(({ user, profile: p }) => {
      setForm({
        name: user.name, title: p?.title || "", credential: p?.credential || "", city: p?.city || "", country: p?.country || COUNTRIES[0],
        timeZone: p?.timeZone || ZONES[0], discipline: p?.discipline || "", years: p?.years ?? 0, bio: p?.bio || "",
      });
      setFees(p ? { fee60: p.fee60, fee30: p.fee30 } : null);
    });
  }, []);
  if (!form) return <p className="muted">Loading…</p>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setMsg({ ok: "", err: "" });
    try { await api("/api/consultant/profile", { method: "PUT", body: form }); setMsg({ ok: "Saved.", err: "" }); } catch (e2) { setMsg({ ok: "", err: e2.message }); }
  }

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">My profile</div><h1>How candidates see you</h1></div></div>
      <form className="card" onSubmit={save} style={{ maxWidth: 820 }}>
        <div className="grid g2">
          <div className="field"><label htmlFor="n">Full name</label><input id="n" value={form.name} onChange={set("name")} required /></div>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="field"><label htmlFor="ti">Title</label><input id="ti" value={form.title} onChange={set("title")} placeholder="Dr" /></div>
            <div className="field"><label htmlFor="cr">Credential</label><input id="cr" value={form.credential} onChange={set("credential")} placeholder="CPEng" /></div>
          </div>
          <div className="field"><label htmlFor="ci">City</label><input id="ci" value={form.city} onChange={set("city")} required /></div>
          <div className="field"><label htmlFor="co">Country</label><select id="co" value={form.country} onChange={set("country")}>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="tz">Time zone</label><select id="tz" value={form.timeZone} onChange={set("timeZone")}>{ZONES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="di">Discipline</label><input id="di" value={form.discipline} onChange={set("discipline")} placeholder="Civil & structural" required /></div>
          <div className="field"><label htmlFor="y">Years of experience</label><input id="y" type="number" min="0" max="60" value={form.years} onChange={set("years")} /></div>
          <div className="field"><label>Session fees (set by GIC)</label><input value={fees ? `USD ${fees.fee60} / 60 min · USD ${fees.fee30} / 30 min` : "Set when GIC approves you"} disabled /></div>
        </div>
        <div className="field" style={{ marginTop: 16 }}><label htmlFor="b">Short bio</label><textarea id="b" rows={4} maxLength={1500} value={form.bio} onChange={set("bio")} /></div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
          {msg.err && <p className="err">{msg.err}</p>}
          {msg.ok && <p className="ok">{msg.ok}</p>}
          <button className="btn">Save profile</button>
        </div>
      </form>
    </>
  );
}
