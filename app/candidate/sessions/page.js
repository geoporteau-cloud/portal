"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import SessionsTable from "@/components/SessionsTable";

function Sessions() {
  const booked = useSearchParams().get("booked");
  const [list, setList] = useState(null);
  useEffect(() => { api("/api/bookings").then((d) => setList(d.bookings)); }, []);
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">My sessions</div><h1>Consultations</h1><p>Times are shown in Pakistan time.</p></div></div>
      {booked && <div className="notice green" style={{ marginBottom: 16 }}>Booked. A confirmation is in your messages and your email.</div>}
      <div className="card">{list ? <SessionsTable bookings={list} view="candidate" messagesHref="/candidate/messages" /> : <p className="muted">Loading…</p>}</div>
    </>
  );
}

export default function Page() {
  return <Suspense><Sessions /></Suspense>;
}
