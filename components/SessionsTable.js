"use client";

import Link from "next/link";
import { pkTime } from "@/lib/client";

const pill = (s) => ({ Confirmed: "green", Completed: "blue", Cancelled: "red", "Pending payment": "amber" }[s] || "");

/* Shared by the candidate's "My sessions" and the consultant's queue. */
export default function SessionsTable({ bookings, view, messagesHref, timeZone }) {
  if (!bookings.length) return <p className="text-muted m-0">No sessions yet.</p>;
  const fmt = (d) =>
    timeZone
      ? new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(d))
      : pkTime(d, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " PKT";
  return (
    <div className="tablewrap">
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>{view === "consultant" ? "Candidate" : "Consultant"}</th>
            {view === "consultant" && <th>Discipline · target</th>}
            {view === "consultant" && <th>Raw</th>}
            <th>Length</th><th>Fee</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td className="num">{fmt(b.start)}</td>
              <td>{view === "consultant" ? <><b>{b.candidate.name}</b> · {b.candidate.memberId}</> : <b>{b.consultant.name}</b>}</td>
              {view === "consultant" && <td>{[b.candidate.discipline, b.candidate.targetCountry].filter(Boolean).join(" · ") || "—"}</td>}
              {view === "consultant" && <td className="num">{b.candidate.rawScore ?? "—"}</td>}
              <td>{b.minutes} min</td>
              <td className="num">USD {b.feeUSD}</td>
              <td><span className={`pill ${pill(b.status)}`}>{b.status}</span></td>
              <td className="whitespace-nowrap">
                {view === "consultant" && ["Confirmed", "Completed"].includes(b.status) && <Link className="btn sm mr-1.5" href={`/consultant/scorecard/${b.id}`}>{b.status === "Completed" ? "Scorecard" : "Prep & score"}</Link>}
                <Link className="btn ghost sm" href={`${messagesHref}?to=${view === "consultant" ? b.candidate.id : b.consultant.id}`}>Message</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
