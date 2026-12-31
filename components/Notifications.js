"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { inZone } from "@/lib/time";
import { useMe } from "@/components/AppShell";

/* The notification centre, the same for all three roles. */
export default function Notifications() {
  const me = useMe();
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/api/notifications").then((d) => setList(d.notifications)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function read(id) {
    try {
      await api("/api/notifications", { method: "PATCH", body: id ? { id } : {} });
      window.dispatchEvent(new Event("gic:read"));
      await load();
    } catch (e) { setErr(e.message); }
  }
  const unread = (list || []).filter((n) => !n.read).length;

  return (
    <>
      <div className="pagehead">
        <div><div className="eyebrow">Notifications</div><h1>What is new</h1><p>{list ? (unread ? `${unread} unread` : "You are up to date.") : "Loading…"}</p></div>
        {unread > 0 && <button className="btn ghost" onClick={() => read()}>Mark all as read</button>}
      </div>
      {err && <p className="err">{err}</p>}
      <div className="card">
        {list?.length === 0 && <p className="text-muted m-0">Nothing yet. Updates on documents, sessions, scores, courses and internships appear here.</p>}
        {(list || []).map((n) => (
          <div key={n.id} className={`flex items-start justify-between gap-3 py-3 border-b border-line last:border-b-0 ${n.read ? "opacity-70" : ""}`}>
            <div className="min-w-0">
              <div className="font-bold">{!n.read && <span className="pill blue mr-1.5">New</span>}{n.link ? <Link href={n.link} className="text-ink" onClick={() => !n.read && read(n.id)}>{n.title}</Link> : n.title}</div>
              {n.body && <div className="text-[13px] break-words">{n.body}</div>}
              <div className="text-muted text-[12px]">{inZone(n.at, me?.timeZone)}</div>
            </div>
            {!n.read && <button className="btn ghost sm shrink-0" onClick={() => read(n.id)}>Mark as read</button>}
          </div>
        ))}
      </div>
    </>
  );
}
