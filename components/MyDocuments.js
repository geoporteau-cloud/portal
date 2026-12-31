"use client";

import { useRef, useState } from "react";
import { MAX_UPLOAD_MB, TOO_BIG } from "@/lib/limits";
import { api, fileSize } from "@/lib/client";
import { DOC_LABELS } from "@/lib/options";
import { docLabel, docPill } from "@/lib/status";
import History from "@/components/History";

const ACCEPT = ".pdf,.docx,.jpg,.jpeg,.png";
const tooBig = (f) => f && f.size > MAX_UPLOAD_MB * 1024 * 1024;

/* The member's documents: upload, status with GIC's reason, and the answer or new file GIC asked for. */
export default function MyDocuments({ docs, reload, timeZone }) {
  const fileRef = useRef(null);
  const [label, setLabel] = useState(DOC_LABELS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const missing = ["Degree transcript", "CV", "IELTS TRF", "Technical writing sample"].filter((l) => !docs.some((d) => d.label === l));

  async function run(fn) {
    setBusy(true); setErr("");
    try { await fn(); await reload(); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(false); }
  }
  function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) return setErr("Choose a file first.");
    if (tooBig(file)) return setErr(TOO_BIG);
    run(async () => {
      const form = new FormData();
      form.append("file", file);
      form.append("label", label);
      await api("/api/documents", { method: "POST", form });
      fileRef.current.value = "";
    });
  }
  const remove = (id) => confirm("Delete this document?") && run(() => api(`/api/documents/${id}`, { method: "DELETE" }));

  return (
    <div className="card" id="documents">
      <h3>Document vault</h3>
      <div className="flex flex-col gap-2 text-[13px]">
        {docs.map((d) => (
          <div key={d._id} className="px-2.5 py-2 border border-line rounded-md">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-words"><a href={`/api/documents/${d._id}`} target="_blank" rel="noreferrer">{d.label}</a><br /><small className="text-muted">{d.fileName} · {fileSize(d.size)}</small></span>
              <span className="flex items-center gap-1.5 shrink-0">
                <span className={`pill ${docPill(d.status)}`}>{docLabel(d.status)}</span>
                {d.status === "Uploaded" && !d.reviewedAt && !d.versions?.length && !d.aiChecks && <button className="btn danger sm" disabled={busy} onClick={() => remove(d._id)} aria-label={`Delete ${d.label}`}>×</button>}
              </span>
            </div>
            {["Query raised", "Rejected"].includes(d.status) && <Respond d={d} busy={busy} run={run} setErr={setErr} />}
            <History items={d.history} timeZone={timeZone} />
          </div>
        ))}
        {missing.map((l) => <div key={l} className="flex items-center justify-between px-2.5 py-2 border border-line rounded-md"><span>{l}</span><span className="pill amber">Missing</span></div>)}
      </div>
      <div className="drop flex flex-col mt-2.5 gap-2">
        <div className="field"><label htmlFor="dl">Document type</label><select id="dl" value={label} onChange={(e) => setLabel(e.target.value)}>{DOC_LABELS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <input ref={fileRef} type="file" accept={ACCEPT} aria-label="File" />
        <small>PDF, DOCX, JPG or PNG, up to {MAX_UPLOAD_MB} MB. GIC reviews every document. You can also run the AI check on the <a href="/candidate/assessment">assessment page</a>.</small>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="btn sm" onClick={upload} disabled={busy}>{busy ? "Working…" : "Upload"}</button>
      </div>
    </div>
  );
}

function Respond({ d, busy, run, setErr }) {
  const [reply, setReply] = useState("");
  const file = useRef(null);
  const rejected = d.status === "Rejected";
  function send() {
    const f = file.current?.files?.[0];
    if (tooBig(f)) return setErr(TOO_BIG);
    const form = new FormData();
    if (f) form.append("file", f);
    form.append("reply", reply);
    run(() => api(`/api/documents/${d._id}`, { method: "POST", form }));
  }
  return (
    <div className={`notice ${rejected ? "red" : ""} mt-2 flex flex-col gap-2`}>
      <div><b>{rejected ? "Why it was not accepted: " : "GIC asks: "}</b>{d.reviewNote || "Please upload a clearer or correct file."}</div>
      <textarea className="input" rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={rejected ? "Note for GIC (optional)" : "Your answer"} aria-label={`Answer about ${d.label}`} />
      <input ref={file} type="file" accept={ACCEPT} aria-label={`New file for ${d.label}`} />
      <button type="button" className="btn sm self-start" disabled={busy} onClick={send}>{rejected ? "Resubmit" : "Send answer"}</button>
    </div>
  );
}
