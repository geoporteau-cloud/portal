"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import SessionsTable from "@/components/SessionsTable";
import { useMe } from "@/components/AppShell";

function Sessions() {
  const booked = useSearchParams().get("booked");
  const me = useMe();
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/api/bookings").then((d) => setList(d.bookings)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">My sessions</div><h1>Consultations</h1><p>Times are in your time zone{me ? ` (${me.timeZone})` : ""}. You can change it on your profile.</p></div></div>
      {booked && <div className="notice green mb-4">Booked. The details are in your notifications.</div>}
      {err && <p className="err">{err}</p>}
      <div className="card">{list && me ? <SessionsTable bookings={list} view="candidate" timeZone={me.timeZone} reload={load} /> : <p className="text-muted">Loading…</p>}</div>
    </>
  );
}

export default function Page() {
  return <Suspense><Sessions /></Suspense>;
}
