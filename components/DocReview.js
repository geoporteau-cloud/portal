"use client";

import { useState } from "react";
import { docLabel, docPill } from "@/lib/status";
import { inZone } from "@/lib/time";
import History from "@/components/History";

const sev = { info: "", review: "amber", serious: "red" };

/* Verify, query or reject, with the reason the member will read. */
export function Decide({ current, onDecide, name }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (status) => { setBusy(true); if (await onDecide(status, note)) setNote(""); setBusy(false); };
  return (
    <div className="flex flex-col gap-2 mt-2">
      <input className="input" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="Reason (needed for a query or a rejection; the member sees it)" aria-label={`Reason for ${name}`} />
      <div className="flex flex-wrap gap-2">
        {current !== "Verified" && <button className="btn sm" disabled={busy} onClick={() => go("Verified")}>Verify</button>}
        {current !== "Query raised" && <button className="btn ghost sm" disabled={busy} onClick={() => go("Query raised")}>Raise a query</button>}
        {current !== "Rejected" && <button className="btn danger sm" disabled={busy} onClick={() => go("Rejected")}>Reject</button>}
      </div>
    </div>
  );
}

/* One document for GIC: the file, what the AI noticed, its history and the decision. `decide` returns true on success. */
export default function DocReview({ d, decide }) {
  const ai = d.aiCheck;
  return (
    <div className="py-3 border-b border-line last:border-b-0 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer"><b>{d.label}</b></a> <span className="text-muted">{d.fileName} · submitted {inZone(d.submittedAt || d.createdAt)}</span></span>
        <span className={`pill ${docPill(d.status)}`}>{docLabel(d.status)}</span>
      </div>
      {d.reviewedAt && <div className="text-muted text-[12px]">Last decision by {d.reviewedBy}, {inZone(d.reviewedAt)}{d.reviewNote && `: ${d.reviewNote}`}</div>}
      {ai ? (
        <div className="notice mt-1.5">
          <b>AI notes, for you to check (not proof).</b> {ai.summary} Name match: {String(ai.nameMatch || "").replace("_", " ")}.
          {ai.flags?.map((f, i) => <div key={i} className="mt-1"><span className={`pill ${sev[f.severity]}`}>{f.severity}</span> {f.text}</div>)}
          {ai.consistency?.filter((c) => c.status === "inconsistent").map((c, i) => <div key={"c" + i} className="mt-1"><span className="pill amber">Differs from profile</span> {c.item}: {c.detail}</div>)}
        </div>
      ) : <div className="text-muted text-[12px]">Not checked by the AI.</div>}
      {d.versions?.length > 0 && <div className="text-[12px] mt-1">Earlier files: {d.versions.map((v, i) => <a key={i} className="mr-2" href={`/api/documents/${d.id}?v=${i}`} target="_blank" rel="noreferrer">{v.fileName}</a>)}</div>}
      <History items={d.history} />
      <Decide name={d.label} current={d.status} onDecide={(status, note) => decide({ kind: "document", docId: d.id, version: d.versions?.length || 0, status, note })} />
    </div>
  );
}
