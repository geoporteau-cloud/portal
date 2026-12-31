"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { integrityHelp } from "@/lib/status";
import DocReview, { Decide } from "@/components/DocReview";
import History from "@/components/History";

const TABS = [["documents", "Documents"], ["academics", "Members with academic entries"], ["waiting", "Waiting for the member"], ["integrity", "Integrity"]];

function Review() {
  const router = useRouter();
  const tab = useSearchParams().get("tab") || "documents";
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const latest = useRef(0);
  const load = async () => {
    const n = ++latest.current;
    try { const d = await api("/api/admin/review?tab=" + encodeURIComponent(tab)); if (n === latest.current) setData(d); } catch (e) { setMsg({ ok: "", err: e.message }); }
  };
  useEffect(() => { setData((d) => d && { ...d, items: null }); load(); }, [tab]);

  async function decide(body) {
    setMsg({ ok: "", err: "" });
    try { await api("/api/admin/review", { method: "PATCH", body }); await load(); setMsg({ ok: body.kind === "integrity" ? "Saved." : "Saved. The member has been told.", err: "" }); return true; } catch (e) { setMsg({ ok: "", err: e.message }); return false; }
  }

  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">GIC administration</div><h1>Review queue</h1><p>The AI only raises leads. You decide, and the member sees your reason.</p></div></div>
      <div className="flex flex-wrap gap-2 mb-4">
        {TABS.map(([k, l]) => <button key={k} className={`btn sm ${tab === k ? "" : "ghost"}`} aria-pressed={tab === k} onClick={() => router.push(`/admin/review?tab=${k}`)}>{l} <span className="num opacity-70">{data?.counts?.[k] ?? ""}</span></button>)}
      </div>
      <div role="status">{msg.err && <p className="err mb-2">{msg.err}</p>}{msg.ok && <p className="ok mb-2">{msg.ok}</p>}</div>
      {!data?.items ? <p className="text-muted">Loading…</p> : data.items.length === 0 ? <div className="card"><p className="text-muted m-0">Nothing here right now.</p></div> : (
        <div className="flex flex-col gap-4">
          {data.items.map((m) => (
            <div className="card" key={m.profileId}>
              <h3 className="m-0"><Link href={`/admin/members/${m.userId}`}>{m.name}</Link> <span className="text-muted text-[13px] font-sans">{m.memberId}</span></h3>
              {tab === "integrity" && <Integrity m={m} decide={decide} />}
              {m.docs.map((d) => <DocReview key={d.id} d={d} decide={decide} />)}
              {m.academics.map((a) => (
                <div key={a.id} className="py-3 border-b border-line last:border-b-0 text-[13px]">
                  <b>{a.stage}</b> · {a.institution || "—"} · {a.result || "—"}
                  {a.note && <div className="text-muted text-[12px]">Last note: {a.note}</div>}
                  <History items={a.history} />
                  <Decide name={a.stage} current={a.status} onDecide={(status, note) => decide({ kind: "academic", profileId: m.profileId, academicId: a.id, status, note })} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Integrity({ m, decide }) {
  const [v, setV] = useState({ integrity: m.integrity, note: "" });
  return (
    <div className="mt-2 flex flex-col gap-2 text-[13px]">
      <div className="flex flex-wrap gap-2">
        <select className="input !w-auto" value={v.integrity} onChange={(e) => setV({ ...v, integrity: e.target.value })} aria-label={`Integrity of ${m.name}`}>{["Clear", "Hold", "Flagged"].map((x) => <option key={x}>{x}</option>)}</select>
        <input className="input flex-1 !w-auto min-w-48" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="Why (kept in the activity log)" aria-label="Reason" />
        <button className="btn sm" disabled={v.integrity === m.integrity} onClick={() => decide({ kind: "integrity", profileId: m.profileId, ...v })}>Save</button>
      </div>
      <div className="text-muted">{integrityHelp[v.integrity]}</div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Review /></Suspense>;
}
