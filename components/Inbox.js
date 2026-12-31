"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { MAX_UPLOAD_MB, TOO_BIG } from "@/lib/limits";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { api, initials, fileSize } from "@/lib/client";

/* Times are shown in the viewer's own time zone, taken from the browser. */
const clock = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
function dayLabel(d) {
  const day = new Date(d);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day.toDateString() === new Date().toDateString()) return "Today";
  if (day.toDateString() === yesterday.toDateString()) return "Yesterday";
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function InboxInner() {
  const to = useSearchParams().get("to");
  const router = useRouter();
  const path = usePathname();
  const [chats, setChats] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const bodyRef = useRef(null);
  const fileRef = useRef(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const n = ++latest.current;
    const d = await api(`/api/messages${to ? `?with=${encodeURIComponent(to)}` : ""}`);
    if (n !== latest.current) return; // a newer request has been sent since
    setChats(d.chats);
    window.dispatchEvent(new Event("gic:read"));
  }, [to]);

  // Check for new messages every 5 seconds while the tab is on screen.
  useEffect(() => {
    setErr("");
    load().catch((e) => setErr(e.message));
    const tick = () => document.visibilityState === "visible" && load().catch(() => {});
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const chat = chats?.find((c) => c.key === to);
  const lastId = chat?.messages.at(-1)?.id;
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [to, lastId]);

  const text = drafts[to] || "";
  const setText = (v) => setDrafts((d) => ({ ...d, [to]: v }));

  async function send(e) {
    e?.preventDefault();
    if ((!text.trim() && !file) || busy) return;
    if (file && file.size > MAX_UPLOAD_MB * 1024 * 1024) return setErr(TOO_BIG);
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.append("to", to);
      form.append("body", text);
      if (file) form.append("file", file);
      await api("/api/messages", { method: "POST", form });
      setText("");
      pickFile(null);
      await load();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  function pickFile(f) {
    setFile(f);
    if (!f && fileRef.current) fileRef.current.value = "";
  }
  useEffect(() => { pickFile(null); }, [to]); // a file chosen for one chat must not go to another

  // Enter sends, Shift+Enter starts a new line.
  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  }

  const shown = (chats || []).filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="chat">
      <aside className={`chat-list ${to ? "max-mob:hidden" : ""}`}>
        <div className="chat-head">
          <input className="input w-full" type="search" placeholder="Search chats" aria-label="Search chats" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {!chats ? <p className="text-muted px-3.5">{err || "Loading…"}</p> : shown.length === 0 ? <p className="text-muted px-3.5">{search ? "No chats found." : "No messages yet."}</p> : shown.map((c) => {
            const last = c.messages.at(-1);
            return (
              <button type="button" className="chat-row" key={c.key} aria-current={c.key === to} onClick={() => router.push(`${path}?to=${encodeURIComponent(c.key)}`)}>
                <span className={`avatar ${c.system ? "g" : "t"}`}>{initials(c.name)}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex justify-between gap-2">
                    <b className="truncate">{c.name}</b>
                    {last && <span className="shrink-0 text-[11px] text-muted">{dayLabel(last.createdAt) === "Today" ? clock(last.createdAt) : dayLabel(last.createdAt)}</span>}
                  </span>
                  <span className="flex justify-between gap-2">
                    <span className="truncate text-[12px] text-muted">{drafts[c.key] && c.key !== to ? `Draft: ${drafts[c.key]}` : last ? `${last.mine ? "You: " : ""}${last.body || last.file?.name || ""}` : "New chat"}</span>
                    {c.unread > 0 && <span className="chat-count">{c.unread}</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className={`chat-pane ${to ? "" : "max-mob:hidden"}`}>
        {!chat ? (
          <div className="chat-body items-center justify-center text-center text-muted">{to && chats ? "This chat is not available." : "Select a chat to read and reply."}</div>
        ) : (
          <>
            <div className="chat-head">
              <button type="button" className="btn ghost sm mob:hidden" onClick={() => router.push(path)} aria-label="Back to chats">←</button>
              <span className={`avatar ${chat.system ? "g" : "t"}`}>{initials(chat.name)}</span>
              <b className="truncate">{chat.name}</b>
            </div>
            <div className="chat-body" ref={bodyRef}>
              {chat.messages.length === 0 && <p className="self-center text-muted">No messages yet. Say hello.</p>}
              {chat.messages.map((m, i) => {
                const day = dayLabel(m.createdAt);
                const newDay = i === 0 || dayLabel(chat.messages[i - 1].createdAt) !== day;
                return (
                  <div className="contents" key={m.id}>
                    {newDay && <div className="chat-day">{day}</div>}
                    <div className={`bubble ${m.mine ? "mine" : ""}`}>
                      {m.file && <a className="block break-all" href={`/api/messages/${m.id}`} target="_blank" rel="noreferrer">{m.file.name} ({fileSize(m.file.size)})</a>}
                      {m.body}
                      <small>
                        {clock(m.createdAt)}
                        {m.mine && <i className={m.read ? "seen" : ""} title={m.read ? "Read" : "Sent"}>{m.read ? "✓✓" : "✓"}</i>}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
            {err && <p className="err px-3.5 my-1">{err}</p>}
            {chat.system ? (
              <div className="chat-compose justify-center text-[12px] text-muted">These are automatic notifications. You can&apos;t reply here.</div>
            ) : (
              <form className="chat-compose" onSubmit={send}>
                <input ref={fileRef} type="file" className="hidden" accept=".pdf,.docx,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] || null)} aria-label="Attach a file" />
                {file ? <button type="button" className="btn ghost sm max-w-32 truncate" onClick={() => pickFile(null)} aria-label={`Remove ${file.name}`}>× {file.name}</button> : <button type="button" className="btn ghost sm" onClick={() => fileRef.current.click()}>Attach</button>}
                <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} maxLength={4000} placeholder="Type a message" aria-label="Message" />
                <button className="chat-send" disabled={busy || (!text.trim() && !file)} aria-label="Send">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 20.5 22 12 3 3.5V10l12 2-12 2z" /></svg>
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default function Inbox() {
  return <Suspense><InboxInner /></Suspense>;
}
