"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { inZone } from "@/lib/time";
import { bookingPill } from "@/lib/status";
import Modal from "@/components/Modal";

/* Shared by the member's "My sessions" and the consultant's queue. All times are in the viewer's own time zone. */
export default function SessionsTable({ bookings, view, timeZone, reload }) {
  const [act, setAct] = useState(null); // { kind: "cancel" | "move" | "link" | "feedback", b }
  const consultant = view === "consultant";
  if (!bookings.length) return <p className="text-muted m-0">No sessions yet.</p>;
  const ahead = (b) => b.status === "Confirmed" && new Date(b.start) > new Date();
  return (
    <div className="tablewrap">
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>{consultant ? "Member" : "Consultant"}</th>
            {consultant && <th>Discipline · target</th>}
            {consultant && <th>AI score</th>}
            <th>Length</th><th>Fee</th><th>Status</th><th>Meeting</th><th></th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td className="num">{inZone(b.start, timeZone)}</td>
              <td>{consultant ? <><b>{b.candidate.name}</b> · {b.candidate.memberId}</> : <b>{b.consultant.name}</b>}</td>
              {consultant && <td>{[b.candidate.discipline, b.candidate.targetCountry].filter(Boolean).join(" · ") || "—"}</td>}
              {consultant && <td className="num">{b.candidate.rawScore ?? "—"}</td>}
              <td className="whitespace-nowrap">{b.minutes} min</td>
              <td className="num whitespace-nowrap">USD {b.feeUSD}{!consultant && b.status !== "Cancelled" && <div className="text-muted text-[12px]">Payment: {b.payment}</div>}</td>
              <td><span className={`pill ${bookingPill(b.status)}`}>{b.status}</span>{b.status === "Cancelled" && b.cancelledBy && <div className="text-muted text-[12px]">by {b.cancelledBy}{b.cancelReason && `: ${b.cancelReason}`}</div>}</td>
              <td>
                {b.status !== "Confirmed" ? "—" : b.meetingUrl ? <a href={b.meetingUrl} target="_blank" rel="noreferrer">Join</a> : <span className="text-muted">{consultant ? "No link" : "Link not added yet"}</span>}
                {consultant && b.status === "Confirmed" && <div><button className="btn ghost sm mt-1" onClick={() => setAct({ kind: "link", b })}>{b.meetingUrl ? "Change link" : "Add link"}</button></div>}
              </td>
              <td>
                <span className="flex flex-wrap gap-1.5">
                  {consultant && ["Confirmed", "Completed"].includes(b.status) && <Link className="btn sm" href={`/consultant/scorecard/${b.id}`}>{b.status === "Completed" ? "Scorecard" : "Prep & score"}</Link>}
                  {ahead(b) && <button className="btn ghost sm" onClick={() => setAct({ kind: "move", b })}>Reschedule</button>}
                  {ahead(b) && <button className="btn danger sm" onClick={() => setAct({ kind: "cancel", b })}>Cancel</button>}
                  {!consultant && b.status === "Completed" && <button className="btn sm" onClick={() => setAct({ kind: "feedback", b })}>{b.feedback ? `Your rating: ${b.feedback.rating}/5` : "Rate session"}</button>}
                  <Link className="btn ghost sm" href={`/${consultant ? "consultant" : "candidate"}/messages?to=${consultant ? b.candidate.id : b.consultant.id}`}>Message</Link>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {act && <SessionAction {...act} timeZone={timeZone} mustExplain={view !== "candidate"} onClose={() => setAct(null)} onDone={() => { setAct(null); reload(); }} />}
    </div>
  );
}

const TITLES = { cancel: "Cancel this session", move: "Choose a new time", link: "Meeting link", feedback: "How was your session?" };

export function SessionAction({ kind, b, timeZone, mustExplain, onClose, onDone }) {
  const [slots, setSlots] = useState(null);
  const [v, setV] = useState({ reason: "", slotId: "", meetingUrl: b.meetingUrl || "", rating: b.feedback?.rating || 5, comment: b.feedback?.comment || "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (kind === "move" && slots === null) { setSlots(undefined); api(`/api/bookings/${b.id}`).then((d) => setSlots(d.slots)).catch((e) => { setSlots([]); setErr(e.message); }); }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    const body = { cancel: { reason: v.reason }, move: { slotId: v.slotId }, link: { meetingUrl: v.meetingUrl.trim() }, feedback: { rating: Number(v.rating), comment: v.comment } }[kind];
    try { await api(`/api/bookings/${b.id}`, { method: "PATCH", body: { action: kind, ...body } }); onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  }
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <Modal title={TITLES[kind]} eyebrow={inZone(b.start, timeZone)} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={submit}>
        {kind === "cancel" && <div className="field"><label htmlFor="rs">Reason {mustExplain ? "(the member sees it)" : "(optional, the consultant sees it)"}</label><textarea id="rs" rows={3} maxLength={300} value={v.reason} onChange={set("reason")} required={mustExplain} /></div>}
        {kind === "move" && (!slots ? <p className="text-muted">Loading times…</p> : slots.length === 0 ? <p className="text-muted">No other open {b.minutes}-minute times yet.</p> : (
          <div className="field"><label htmlFor="sl">Open times</label><select id="sl" value={v.slotId} onChange={set("slotId")} required><option value="">Choose…</option>{slots.map((s) => <option key={s.id} value={s.id}>{inZone(s.start, timeZone)}</option>)}</select></div>
        ))}
        {kind === "link" && <div className="field"><label htmlFor="ml">Zoom, Google Meet or Teams link</label><input id="ml" type="url" value={v.meetingUrl} onChange={set("meetingUrl")} placeholder="https://" /></div>}
        {kind === "feedback" && (
          <>
            <div className="field"><label htmlFor="rt">Rating</label><select id="rt" value={v.rating} onChange={set("rating")}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}</select></div>
            <div className="field"><label htmlFor="cm">Comment (the consultant and GIC see it)</label><textarea id="cm" rows={3} maxLength={1000} value={v.comment} onChange={set("comment")} /></div>
          </>
        )}
        {err && <p className="err">{err}</p>}
        <div className="flex justify-end gap-2.5"><button type="button" className="btn ghost" onClick={onClose}>Close</button><button className={`btn ${kind === "cancel" ? "danger" : ""}`} disabled={busy || (kind === "move" && !v.slotId)}>{busy ? "Saving…" : kind === "cancel" ? "Cancel session" : "Save"}</button></div>
      </form>
    </Modal>
  );
}
