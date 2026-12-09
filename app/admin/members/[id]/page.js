"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, pkTime } from "@/lib/client";

const bandPill = { Green: "green", Amber: "amber", Red: "red" };
const sev = { info: "", review: "amber", serious: "red" };

export default function Member() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const load = () => api(`/api/admin/members/${id}`).then((r) => { setD(r); setNote(r.profile.adminNote || ""); }).catch((e) => setMsg({ ok: "", err: e.message }));
  useEffect(() => { load(); }, [id]);

  async function patch(body, ok) {
    setMsg({ ok: "", err: "" });
    try { await api(`/api/admin/members/${id}`, { method: "PATCH", body }); await load(); setMsg({ ok, err: "" }); } catch (e) { setMsg({ ok: "", err: e.message }); }
  }
  if (!d) return <p className={msg.err ? "err" : "text-muted"}>{msg.err || "Loading…"}</p>;
  const { user, profile: p } = d;

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">Member</div><h1>{user.name}</h1><p>{user.memberId} · {user.email} · joined {pkTime(user.createdAt, { dateStyle: "medium" })}{!user.emailVerified && " · email not verified"}</p></div>
        <div className="flex items-center gap-2.5"><Link className="btn ghost" href="/admin/members">All members</Link>{d.band && <span className={`pill ${bandPill[d.band]}`}>{d.band} band</span>}</div>
      </div>
      {msg.err && <p className="err">{msg.err}</p>}
      {msg.ok && <p className="ok">{msg.ok}</p>}
      <div className="grid gap-4 grid-cols-1 desk:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-4">
          <div className="card">
            <h3>Scores</h3>
            <div className="grid gap-3 grid-cols-3 mb-3">
              <div className="stile"><div className="t">AI</div><div className="v num">{p.rawScore ?? "—"}</div></div>
              <div className="stile"><div className="t">Consultant</div><div className="v num">{p.consultantScore ?? "—"}</div></div>
              <div className="stile"><div className="t">Verified</div><div className="v num">{p.verifiedScore ?? "—"}</div></div>
            </div>
            <div className="tablewrap"><table className="table"><thead><tr><th>Domain</th><th>Weight</th><th>AI</th><th>Consultant</th></tr></thead><tbody>
              {d.domains.map((x) => <tr key={x.key}><td>{x.label}{x.note && <div className="text-muted text-[12px]">{x.note}</div>}</td><td className="num">{x.weight}</td><td className="num">{x.ai ? x.score ?? "—" : "n/a"}</td><td className="num">{x.consultant ?? "—"}</td></tr>)}
            </tbody></table></div>
            {d.scorecards[0] && <div className="notice mt-3 text-[13px]"><b>Latest scorecard notes (private).</b> {d.scorecards[0].notes || "None."}</div>}
          </div>
          <div className="card">
            <h3>Profile</h3>
            <p className="my-1 text-[13px]">{[p.discipline, p.targetCountry, p.university, p.graduationYear, p.experience].filter(Boolean).join(" · ") || "Not filled in"}</p>
            <div className="tablewrap"><table className="table"><thead><tr><th>Stage</th><th>Institution</th><th>Result</th><th>Status</th></tr></thead><tbody>
              {(p.academics || []).map((a) => <tr key={String(a._id)}><td>{a.stage}</td><td>{a.institution}</td><td>{a.result}</td><td><span className={`pill ${a.status === "Verified" ? "green" : a.status === "Pending" ? "" : "amber"}`}>{a.status}</span></td></tr>)}
            </tbody></table></div>
            <p className="text-muted text-[12px] mb-0">Verification is set from the <Link href="/admin/review">Review queue</Link>.</p>
          </div>
          <div className="card">
            <h3>Documents</h3>
            {d.docs.length === 0 && <p className="text-muted m-0">None uploaded.</p>}
            {d.docs.map((x) => (
              <div key={x.id} className="py-2 border-b border-line last:border-b-0 text-[13px]">
                <a href={`/api/documents/${x.id}`} target="_blank" rel="noreferrer"><b>{x.label}</b></a> <span className="text-muted">{x.fileName}</span> <span className={`pill ${x.status === "Parsed" ? "green" : x.status === "Flagged" ? "amber" : x.status === "Rejected" ? "red" : ""}`}>{x.status}</span>
                {x.summary && <div>{x.summary}</div>}
                {x.flags.map((f, i) => <div key={i}><span className={`pill ${sev[f.severity]}`}>{f.severity}</span> {f.text}</div>)}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="card">
            <h3>Integrity</h3>
            <select className="input" value={p.integrity} onChange={(e) => patch({ integrity: e.target.value }, "Integrity updated.")} aria-label="Integrity status">{["Clear", "Hold", "Flagged"].map((x) => <option key={x}>{x}</option>)}</select>
            <p className="text-muted text-[12px] mb-0">Flagged forces the Red band and blocks internship referrals.</p>
          </div>
          <div className="card">
            <h3>Private GIC note</h3>
            <textarea className="input" rows={4} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Private note" />
            <button className="btn sm mt-2" onClick={() => patch({ adminNote: note }, "Note saved.")}>Save note</button>
            <p className="text-muted text-[12px] mb-0">Never shown to the member.</p>
          </div>
          <div className="card">
            <h3>Sessions</h3>
            {d.bookings.length === 0 ? <p className="text-muted m-0">No sessions.</p> : d.bookings.map((b) => <div key={b.id} className="text-[13px] py-1">{pkTime(b.start)} · {b.consultant} · {b.minutes} min · <span className="pill">{b.status}</span></div>)}
          </div>
          <div className="card">
            <h3>Assessment and plan</h3>
            <p className="my-1 text-[13px]">English: {d.english ? `${d.english.score}/5, band ${d.english.band}` : "not done"}</p>
            <p className="my-1 text-[13px]">Technical test: {d.technical ? `${d.technical.score}/5` : "not done"}</p>
            <p className="my-1 text-[13px]">Training plan: {d.plan ? `${d.plan.provisional ? "provisional" : "built"} · ${pkTime(d.plan.createdAt, { dateStyle: "medium" })}` : "none"}</p>
          </div>
          <div className="card">
            <h3>Internships</h3>
            {d.placements.length === 0 ? <p className="text-muted m-0">None.</p> : d.placements.map((x) => <div key={x.id} className="text-[13px] py-1">{x.institute} · <span className="pill blue">{x.stage}</span></div>)}
            <p className="text-muted text-[12px] mb-0 mt-2">{p.placementConsentAt ? "Agreed to share profile with institutes." : "Has not agreed to share profile with institutes."}</p>
          </div>
        </div>
      </div>
    </>
  );
}
