"use client";

import { Fragment, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { DISCIPLINES, COUNTRIES, EXPERIENCE } from "@/lib/options";
import { ZONES, DEFAULT_ZONE } from "@/lib/time";
import { entryPill, integrityPill, integrityHelp } from "@/lib/status";
import MyDocuments from "@/components/MyDocuments";
import History from "@/components/History";

export default function Profile() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [docs, setDocs] = useState([]);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [saving, setSaving] = useState(false);

  const load = () =>
    api("/api/profile").then((d) => {
      setData(d);
      setForm({
        name: d.user.name,
        phone: d.profile.phone || "",
        discipline: d.profile.discipline || "",
        targetCountry: d.profile.targetCountry || "",
        linkedin: d.profile.linkedin || "",
        timeZone: d.profile.timeZone || DEFAULT_ZONE,
        university: d.profile.university || "",
        graduationYear: d.profile.graduationYear || "",
        experience: d.profile.experience || "",
        academics: (d.profile.academics || []).map((a) => ({ ...a, _id: String(a._id) })),
      });
    });
  // Refreshes the checklist without touching what is being typed in the form.
  const refresh = () => api("/api/profile").then(setData);
  const loadDocs = () => api("/api/documents").then((d) => setDocs(d.docs));
  useEffect(() => { load(); loadDocs(); }, []);

  if (!form) return <p className="text-muted">Loading…</p>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setAcad = (i, k) => (e) => {
    const academics = form.academics.slice();
    academics[i] = { ...academics[i], [k]: e.target.value };
    setForm({ ...form, academics });
  };

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMsg({ ok: "", err: "" });
    try {
      await api("/api/profile", { method: "PUT", body: { ...form, graduationYear: form.graduationYear || null } });
      await load();
      setMsg({ ok: "Saved.", err: "" });
    } catch (err) {
      setMsg({ ok: "", err: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">My profile</div><h1>Profile &amp; documents</h1><p>Everything the AI engine reads before a consultant sees you.</p></div>
        <span className="pill blue">Profile {data.completeness}% complete</span>
      </div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <form className="flex flex-col gap-4" onSubmit={save}>
          <div className="card">
            <h3>About you</h3>
            <div className="grid gap-4 grid-cols-1 mob:grid-cols-2">
              <div className="field"><label htmlFor="name">Full name</label><input id="name" value={form.name} onChange={set("name")} required /></div>
              <div className="field"><label htmlFor="email">Email</label><input id="email" value={data.user.email} disabled /></div>
              <div className="field"><label htmlFor="disc">Discipline</label><select id="disc" value={form.discipline} onChange={set("discipline")}><option value="">Choose…</option>{DISCIPLINES.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="ctry">Target country</label><select id="ctry" value={form.targetCountry} onChange={set("targetCountry")}><option value="">Choose…</option>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="uni">University</label><input id="uni" value={form.university} onChange={set("university")} placeholder="NUST Islamabad" /></div>
              <div className="field"><label htmlFor="yr">Graduation year</label><input id="yr" type="number" min="1970" max="2100" value={form.graduationYear} onChange={set("graduationYear")} /></div>
              <div className="field"><label htmlFor="exp">Experience</label><select id="exp" value={form.experience} onChange={set("experience")}><option value="">Choose…</option>{EXPERIENCE.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="ph">Phone</label><input id="ph" value={form.phone} onChange={set("phone")} placeholder="+92 3xx xxxxxxx" /></div>
              <div className="field"><label htmlFor="li">LinkedIn (optional)</label><input id="li" type="url" value={form.linkedin} onChange={set("linkedin")} placeholder="https://www.linkedin.com/in/…" /></div>
              <div className="field"><label htmlFor="tz">Your time zone</label><select id="tz" value={form.timeZone} onChange={set("timeZone")}>{[...new Set([form.timeZone, ...ZONES])].map((x) => <option key={x}>{x}</option>)}</select></div>
            </div>
          </div>
          <div className="card">
            <h3>Academic record</h3>
            <div className="tablewrap">
              <table className="table">
                <thead><tr><th>Stage</th><th>Institution</th><th>Result</th><th>Verification</th></tr></thead>
                <tbody>
                  {form.academics.map((a, i) => (
                    <Fragment key={a._id || i}>
                    <tr>
                      <td className="min-w-32.5"><input className="input" value={a.stage} onChange={setAcad(i, "stage")} aria-label="Stage" /></td>
                      <td className="min-w-40"><input className="input" value={a.institution} onChange={setAcad(i, "institution")} aria-label="Institution" /></td>
                      <td className="min-w-32.5"><input className="input" value={a.result} onChange={setAcad(i, "result")} aria-label="Result" placeholder="CGPA 3.41 / 4.00" /></td>
                      <td><span className={`pill ${entryPill(a.status)}`}>{a.status || "Pending"}</span></td>
                    </tr>
                    {(a.note || a.history?.length > 0) && <tr><td colSpan={4}>{["Query raised", "Rejected"].includes(a.status) && <EntryQuery a={a} reload={load} />}<History items={a.history} timeZone={data.profile.timeZone} /></td></tr>}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="btn ghost sm mt-2.5" onClick={() => setForm({ ...form, academics: [...form.academics, { stage: "", institution: "", result: "" }] })}>Add a row</button>
            <p className="text-muted text-[12px] mt-2.5 mb-0 mx-0">GIC verifies each entry against your documents. Changing an entry sends it back to Pending.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 justify-end">
            {msg.err && <p className="err">{msg.err}</p>}
            {msg.ok && <p className="ok">{msg.ok}</p>}
            <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          </div>
        </form>
        <div className="flex flex-col gap-4">
          <Checklist items={data.items} />
          <MyDocuments docs={docs} timeZone={data.profile.timeZone} reload={async () => { await loadDocs(); await refresh(); }} />
          <div className="card">
            <h3>Integrity status</h3>
            <p className="mt-0 mb-2 mx-0"><span className={`pill ${integrityPill(data.profile.integrity)}`}>{data.profile.integrity}</span></p>
            <p className="text-muted m-0 text-[13px]">{integrityHelp[data.profile.integrity]} Only a person at GIC can change this status, never the AI. Confirmed falsification sets the Red band.</p>
          </div>
        </div>
      </div>
    </>
  );
}

function Checklist({ items }) {
  return (
    <div className="card">
      <h3>Profile checklist</h3>
      {items.map((i) => (
        <div key={i.label} className="flex items-center justify-between gap-2 py-1.5 border-b border-line last:border-b-0 text-[13px]"><span>{i.label}</span><span className={`pill ${i.done ? "green" : "amber"}`}>{i.done ? "Complete" : "Required"}</span></div>
      ))}
    </div>
  );
}

function EntryQuery({ a, reload }) {
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const send = async () => { setErr(""); try { await api("/api/profile", { method: "PATCH", body: { academicId: a._id, reply } }); await reload(); } catch (e) { setErr(e.message); } };
  const query = a.status === "Query raised";
  return (
    <div className={`notice ${query ? "" : "red"} flex flex-col gap-2`}>
      <div><b>{query ? "GIC asks: " : "Why it was not accepted: "}</b>{a.note || "Please check this entry."} {!query && "Correct the entry above and save your profile to send it again."}</div>
      {query && <><textarea className="input" rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Your answer. Save any profile changes first." aria-label={`Answer about ${a.stage}`} /><button type="button" className="btn sm self-start" onClick={send}>Send answer</button></>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}
