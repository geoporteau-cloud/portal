"use client";

import { useEffect, useRef, useState } from "react";
import { api, fileSize } from "@/lib/client";
import { DISCIPLINES, COUNTRIES, EXPERIENCE, DOC_LABELS } from "@/lib/options";

const statusPill = (s) => ({ Verified: "green", "Query raised": "amber", Rejected: "red", Parsed: "green" }[s] || "");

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
        discipline: d.profile.discipline || DISCIPLINES[0],
        targetCountry: d.profile.targetCountry || COUNTRIES[0],
        university: d.profile.university || "",
        graduationYear: d.profile.graduationYear || "",
        experience: d.profile.experience || EXPERIENCE[1],
        academics: (d.profile.academics || []).map((a) => ({ ...a, _id: String(a._id) })),
      });
    });
  const loadDocs = () => api("/api/documents").then((d) => setDocs(d.docs));
  useEffect(() => { load(); loadDocs(); }, []);

  if (!form) return <p className="muted">Loading…</p>;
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
      <div className="grid gmain">
        <form className="stack" onSubmit={save}>
          <div className="card">
            <h3>About you</h3>
            <div className="grid g2">
              <div className="field"><label htmlFor="name">Full name</label><input id="name" value={form.name} onChange={set("name")} required /></div>
              <div className="field"><label htmlFor="email">Email</label><input id="email" value={data.user.email} disabled /></div>
              <div className="field"><label htmlFor="disc">Discipline</label><select id="disc" value={form.discipline} onChange={set("discipline")}>{DISCIPLINES.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="ctry">Target country</label><select id="ctry" value={form.targetCountry} onChange={set("targetCountry")}>{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="uni">University</label><input id="uni" value={form.university} onChange={set("university")} placeholder="NUST Islamabad" /></div>
              <div className="field"><label htmlFor="yr">Graduation year</label><input id="yr" type="number" min="1970" max="2100" value={form.graduationYear} onChange={set("graduationYear")} /></div>
              <div className="field"><label htmlFor="exp">Experience</label><select id="exp" value={form.experience} onChange={set("experience")}>{EXPERIENCE.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label htmlFor="ph">Phone</label><input id="ph" value={form.phone} onChange={set("phone")} placeholder="+92 3xx xxxxxxx" /></div>
            </div>
          </div>
          <div className="card">
            <h3>Academic record</h3>
            <div className="tablewrap">
              <table className="table">
                <thead><tr><th>Stage</th><th>Institution</th><th>Result</th><th>Verification</th></tr></thead>
                <tbody>
                  {form.academics.map((a, i) => (
                    <tr key={a._id || i}>
                      <td style={{ minWidth: 130 }}><input className="input" value={a.stage} onChange={setAcad(i, "stage")} aria-label="Stage" /></td>
                      <td style={{ minWidth: 160 }}><input className="input" value={a.institution} onChange={setAcad(i, "institution")} aria-label="Institution" /></td>
                      <td style={{ minWidth: 130 }}><input className="input" value={a.result} onChange={setAcad(i, "result")} aria-label="Result" placeholder="CGPA 3.41 / 4.00" /></td>
                      <td><span className={`pill ${statusPill(a.status)}`}>{a.status || "Pending"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="btn ghost sm" style={{ marginTop: 10 }} onClick={() => setForm({ ...form, academics: [...form.academics, { stage: "", institution: "", result: "" }] })}>Add a row</button>
            <p className="muted" style={{ fontSize: 12, margin: "10px 0 0" }}>GIC verifies each entry against your documents. Changing an entry sends it back to Pending.</p>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            {msg.err && <p className="err">{msg.err}</p>}
            {msg.ok && <p className="ok">{msg.ok}</p>}
            <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          </div>
        </form>
        <div className="stack">
          <DocumentVault docs={docs} reload={() => { loadDocs(); load(); }} />
          <div className="card">
            <h3>Integrity status</h3>
            <p style={{ margin: "0 0 8px" }}><span className={`pill ${data.profile.integrity === "Clear" ? "green" : "red"}`}>{data.profile.integrity}</span></p>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>Any verified falsification results in an automatic Red band and a permanent record flag.</p>
          </div>
        </div>
      </div>
    </>
  );
}

function DocumentVault({ docs, reload }) {
  const fileRef = useRef(null);
  const [label, setLabel] = useState(DOC_LABELS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const missing = ["Degree transcript", "CV", "IELTS TRF", "Technical writing sample"].filter((l) => !docs.some((d) => d.label === l));

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) return setErr("Choose a file first.");
    if (file.size > 20 * 1024 * 1024) return setErr("Files must be 20 MB or smaller.");
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("label", label);
      await api("/api/documents", { method: "POST", form });
      fileRef.current.value = "";
      reload();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this document?")) return;
    try { await api(`/api/documents/${id}`, { method: "DELETE" }); reload(); } catch (e) { setErr(e.message); }
  }

  return (
    <div className="card">
      <h3>Document vault</h3>
      <div className="files">
        {docs.map((d) => (
          <div key={d._id}>
            <span style={{ minWidth: 0 }}>
              <a href={`/api/documents/${d._id}`} target="_blank" rel="noreferrer">{d.label}</a>
              <br /><small className="muted">{d.fileName} · {fileSize(d.size)}</small>
            </span>
            <span className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
              <span className={`pill ${statusPill(d.status)}`}>{d.status}</span>
              {d.status !== "Parsed" && <button className="btn danger sm" onClick={() => remove(d._id)} aria-label={`Delete ${d.label}`}>×</button>}
            </span>
          </div>
        ))}
        {missing.map((l) => (
          <div key={l}><span>{l}</span><span className="pill amber">Missing</span></div>
        ))}
      </div>
      <div className="drop stack" style={{ marginTop: 10, gap: 8 }}>
        <div className="field"><label htmlFor="dl">Document type</label><select id="dl" value={label} onChange={(e) => setLabel(e.target.value)}>{DOC_LABELS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <input ref={fileRef} type="file" accept=".pdf,.docx,.jpg,.jpeg,.png" aria-label="File" />
        <small>PDF, DOCX, JPG or PNG · max 20 MB</small>
        {err && <p className="err">{err}</p>}
        <button type="button" className="btn sm" onClick={upload} disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      </div>
    </div>
  );
}
