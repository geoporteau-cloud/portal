"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, pkTime, initials } from "@/lib/client";

function InboxInner() {
  const to = useSearchParams().get("to");
  const [data, setData] = useState(null);
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/api/messages").then(setData);
  useEffect(() => { load(); }, []);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/messages", { method: "POST", body: { to, body } });
      setBody("");
      load();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  const toName = data?.messages.find((m) => m.fromId === to)?.fromName || data?.messages.find((m) => m.mine && to)?.toName;

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Messages</div><h1>Inbox</h1></div></div>
      {to && (
        <form className="card stack" style={{ marginBottom: 16, gap: 10 }} onSubmit={send}>
          <h3 style={{ margin: 0 }}>New message{toName ? ` to ${toName}` : ""}</h3>
          <textarea className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} required aria-label="Message" />
          {err && <p className="err">{err}</p>}
          <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn sm" disabled={busy}>{busy ? "Sending…" : "Send"}</button></div>
        </form>
      )}
      <div className="card">
        {!data ? <p className="muted">Loading…</p> : data.messages.length === 0 ? <p className="muted" style={{ margin: 0 }}>No messages yet.</p> : data.messages.map((m) => (
          <div className="ccard" key={m.id}>
            <div className={`avatar ${m.mine ? "b" : m.fromId ? "t" : ""}`}>{m.mine ? "You" : initials(m.fromName)}</div>
            <div>
              <div className="nm">{m.mine ? `To ${m.toName}` : m.fromName}</div>
              <div className="meta" style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
            </div>
            <span className={`pill ${!m.read && !m.mine ? "blue" : ""}`}>{pkTime(m.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Inbox() {
  return <Suspense><InboxInner /></Suspense>;
}
