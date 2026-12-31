"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import SessionsTable from "@/components/SessionsTable";

export default function Queue() {
  const [list, setList] = useState(null);
  const [p, setP] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/api/bookings").then((d) => setList(d.bookings)).catch((e) => setErr(e.message));
  useEffect(() => { load(); api("/api/consultant/profile").then(setP).catch((e) => setErr(e.message)); }, []);

  const now = new Date();
  const upcoming = (list || []).filter((b) => new Date(b.start) > now && b.status !== "Cancelled");
  // Sessions that have started and still need a scorecard, then the finished ones.
  const toScore = (list || []).filter((b) => new Date(b.start) <= now && b.status === "Confirmed");
  const finished = (list || []).filter((b) => b.status === "Completed").reverse();
  const week = upcoming.filter((b) => new Date(b.start) - now < 7 * 86400000).length;
  const prof = p?.profile;
  const statusPill = { Calibrated: "green", Watch: "amber", Recalibrate: "amber", Verifying: "blue" }[prof?.status] || "";

  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Consultant console</div>
          <h1>{prof?.title ? prof.title + " " : ""}{p?.user?.name || "…"}{prof?.credential ? `, ${prof.credential}` : ""}</h1>
          <p>{[prof?.city, prof?.discipline].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {prof?.status && <span className={`pill ${statusPill}`}>{prof.status}</span>}
          {prof?.rating && <span className="pill">{prof.rating} ★ · {prof.sessions} sessions</span>}
        </div>
      </div>
      {p && !prof && <div className="notice mb-4">Your profile isn't set up yet. <Link href="/consultant/profile">Complete it</Link> so candidates can find you.</div>}
      {err && <p className="err">{err}</p>}
      {toScore.length > 0 && <div className="notice red mb-4"><b>{toScore.length} scorecard{toScore.length === 1 ? " is" : "s are"} due.</b> The member gets a verified score only after you submit it.</div>}
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-4 mb-4">
        <div className="card kpi"><span className="v num">{week}</span><span className="l">Sessions in the next 7 days</span></div>
        <div className="card kpi teal"><span className="v num">{upcoming.length}</span><span className="l">Upcoming sessions</span></div>
        <div className="card kpi"><span className="v num">{toScore.length}</span><span className="l">Scorecards due</span></div>
        <div className="card kpi gold"><span className="v num">{(list || []).filter((b) => b.status === "Completed").length}</span><span className="l">Completed</span></div>
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-2.5 justify-between mb-2.5">
          <h3 className="m-0">Upcoming sessions</h3>
          <Link className="btn ghost sm" href="/consultant/availability">Manage availability</Link>
        </div>
        {list ? <SessionsTable bookings={upcoming} view="consultant" timeZone={prof?.timeZone} reload={load} /> : <p className="text-muted">Loading…</p>}
      </div>
      {toScore.length > 0 && (
        <div className="card mt-4">
          <h3>Waiting for your scorecard</h3>
          <SessionsTable bookings={toScore} view="consultant" timeZone={prof?.timeZone} reload={load} />
        </div>
      )}
      {finished.length > 0 && (
        <div className="card mt-4">
          <h3>Completed sessions</h3>
          <SessionsTable bookings={finished} view="consultant" timeZone={prof?.timeZone} reload={load} />
        </div>
      )}
    </>
  );
}
