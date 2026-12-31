"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { inZone } from "@/lib/time";
import { bookingPill } from "@/lib/status";
import { SessionAction } from "@/components/SessionsTable";
import History from "@/components/History";
import Modal from "@/components/Modal";

const VIEWS = [["upcoming", "Upcoming"], ["due", "Scorecard due"], ["completed", "Completed"], ["cancelled", "Cancelled"]];

function Sessions() {
  const router = useRouter();
  const view = useSearchParams().get("view") || "upcoming";
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [act, setAct] = useState(null);
  const [pay, setPay] = useState(null); // { id, kind, status, ref }
  const load = () => api("/api/admin/bookings?view=" + encodeURIComponent(view)).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [view]);

  async function savePay(e) {
    e.preventDefault(); setErr("");
    const { id, kind, status, ref } = pay;
    setPay(null);
    try { await api(`/api/admin/bookings/${id}`, { method: "PATCH", body: { [kind]: status, ref } }); } catch (x) { setErr(x.message); }
    load();
  }
  const Pay = ({ b, kind, options }) => <select className="input !w-auto" value={b[kind]} onChange={(e) => setPay({ id: b.id, kind, status: e.target.value, ref: "" })} aria-label={`${kind === "payment" ? "Member payment" : "Consultant payment"} for ${b.candidate.name}`}>{options.map((o) => <option key={o}>{o}</option>)}</select>;

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Sessions</h1><p>Every booking. Record payments here until online payment is connected. Times are in Pakistan time.</p></div><a className="btn ghost" href="/api/admin/export?type=sessions">Export CSV</a></div>
      <div className="flex flex-wrap gap-2 mb-4">{VIEWS.map(([k, l]) => <button key={k} className={`btn sm ${view === k ? "" : "ghost"}`} aria-pressed={view === k} onClick={() => router.push(`/admin/sessions?view=${k}`)}>{l} <span className="num opacity-70">{d?.counts[k] ?? ""}</span></button>)}</div>
      {err && <p className="err">{err}</p>}
      <div className="card"><div className="tablewrap"><table className="table">
        <thead><tr><th>When</th><th>Member</th><th>Consultant</th><th>Fee</th><th>Status</th><th>Member payment</th><th>Consultant payment</th><th></th></tr></thead>
        <tbody>
          {!d ? <tr><td colSpan={8} className="text-muted">Loading…</td></tr> : d.sessions.length === 0 ? <tr><td colSpan={8} className="text-muted">No sessions here.</td></tr> : d.sessions.map((b) => (
            <tr key={b.id}>
              <td className="num">{inZone(b.start)}<div className="text-muted text-[12px]">{b.minutes} min</div><History items={b.history} /></td>
              <td><Link href={`/admin/members/${b.candidate.id}`}>{b.candidate.name}</Link><div className="text-muted text-[12px]">{b.candidate.memberId}</div></td>
              <td>{b.consultant}{b.feedback && <div className="text-muted text-[12px]">Rated {b.feedback.rating}/5{b.feedback.comment && `: ${b.feedback.comment}`}</div>}</td>
              <td className="num whitespace-nowrap">USD {b.fee}</td>
              <td><span className={`pill ${bookingPill(b.status)}`}>{b.status}</span>{b.cancelledBy && <div className="text-muted text-[12px]">by {b.cancelledBy}{b.cancelReason && `: ${b.cancelReason}`}</div>}</td>
              <td><Pay b={b} kind="payment" options={["Due", "Received", "Waived", "Refunded"]} /></td>
              <td>{b.status === "Completed" ? <Pay b={b} kind="payout" options={["Pending", "Paid"]} /> : "—"}</td>
              <td>{view === "upcoming" && <span className="flex flex-wrap gap-1.5"><button className="btn ghost sm" onClick={() => setAct({ kind: "link", b })}>{b.meetingUrl ? "Change link" : "Add link"}</button><button className="btn ghost sm" onClick={() => setAct({ kind: "move", b })}>Reschedule</button><button className="btn danger sm" onClick={() => setAct({ kind: "cancel", b })}>Cancel</button></span>}</td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
      {act && <SessionAction {...act} mustExplain onClose={() => setAct(null)} onDone={() => { setAct(null); load(); }} />}
      {pay && (
        <Modal title={`Mark as ${pay.status}`} eyebrow={pay.kind === "payment" ? "Member payment" : "Consultant payment"} onClose={() => setPay(null)}>
          <form className="flex flex-col gap-3" onSubmit={savePay}>
            <div className="field"><label htmlFor="rf">Reference (optional)</label><input id="rf" maxLength={120} value={pay.ref} onChange={(e) => setPay({ ...pay, ref: e.target.value })} placeholder="Bank transfer number" /></div>
            <div className="flex justify-end gap-2.5"><button type="button" className="btn ghost" onClick={() => setPay(null)}>Close</button><button className="btn">Save</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
export default function Page() {
  return <Suspense><Sessions /></Suspense>;
}
