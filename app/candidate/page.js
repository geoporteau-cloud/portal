"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime, initials } from "@/lib/client";

const DOMAINS = [
  ["Technical & domain competency", 30],
  ["English language proficiency", 15],
  ["Communication, confidence & presence", 15],
  ["Experience & project exposure", 15],
  ["Academic & professional credentials", 15],
  ["Professional readiness & adaptability", 10],
];

function Donut({ value }) {
  const r = 58, C = 2 * Math.PI * r, v = value ?? 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--soft)" strokeWidth="14" />
        {value != null && <circle cx="70" cy="70" r={r} fill="none" stroke="var(--blue)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${(C * v) / 100} ${C}`} />}
      </svg>
      <div className="c"><div><b className="num">{value ?? "—"}</b><br /><span>{value != null ? "raw · of 100" : "not yet scored"}</span></div></div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [recs, setRecs] = useState([]);

  useEffect(() => {
    api("/api/profile").then((d) => {
      setData(d);
      const q = new URLSearchParams({ country: d.profile?.targetCountry || "All countries" });
      api("/api/consultants?" + q).then((r) => setRecs(r.consultants.slice(0, 3))).catch(() => {});
    });
    api("/api/bookings").then((d) => setBookings(d.bookings)).catch(() => {});
  }, []);

  if (!data) return <p className="text-muted">Loading…</p>;
  const { user, profile, completeness } = data;
  const upcoming = bookings.find((b) => b.status === "Confirmed" && new Date(b.start) > new Date());
  const raw = profile?.rawScore ?? null;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const steps = [
    ["Register", "Account created", "done"],
    ["Build profile", `${completeness}% complete`, completeness >= 100 ? "done" : "now"],
    ["AI assessment", raw != null ? `Raw ${raw} / 100` : "Opens soon", raw != null ? "done" : completeness >= 100 ? "now" : "lock"],
    ["Consultation", upcoming ? pkTime(upcoming.start, { day: "numeric", month: "short" }) + " · booked" : "Not booked", upcoming ? "now" : "lock"],
    ["Verified score", "Pending", "lock"],
    ["Development plan", "Pending", "lock"],
    ["Deployment", "Locked", "lock"],
  ];

  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Member dashboard</div>
          <h1>{greet}, {user.name.split(" ")[0]}</h1>
          <p>{user.memberId} · {profile?.discipline || "Discipline not set"} · Target country: {profile?.targetCountry || "not set"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="pill gold">{raw != null ? "Raw score · unverified" : "Not yet assessed"}</span>
          <Link className="btn" href="/candidate/find">Book a consultant</Link>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="card">
          <h3>Your journey</h3>
          <div className="journey">
            {steps.map(([t, s, cls], i) => (
              <div key={t} className={`st ${cls}`}><i>{i + 1}</i><b>{t}</b><span className="text-muted">{s}</span></div>
            ))}
          </div>
        </div>

        {completeness < 100 && (
          <div className="notice">
            Your profile is {completeness}% complete. <Link href="/candidate/profile">Finish your profile and upload documents</Link> so the AI engine can assess you.
          </div>
        )}

        <div className="card">
          <h3>Your GIC Competency Index</h3>
          <div className="scores">
            <Donut value={raw} />
            <div className="stile"><div className="t">Raw score</div><div className="v num">{raw ?? "Pending"}</div><div className="s">AI engine · 40% weighting</div></div>
            <div className="stile"><div className="t">Verified score</div><div className="v num">Pending</div><div className="s">Released within 72 h of your consultation</div></div>
            <div className="stile"><div className="t">Ongoing score</div><div className="v num">Locked</div><div className="s">Unlocks once your verified score is released</div></div>
          </div>
        </div>

        <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="card">
            <h3>Performance by domain</h3>
            {DOMAINS.map(([d, w]) => (
              <div key={d} className="flex flex-wrap items-center gap-2.5 justify-between py-2 px-0 border-b border-line text-[13px]">
                <span>{d}</span><span className="text-muted">{w} pts · pending</span>
              </div>
            ))}
            <p className="text-muted text-[12px] mt-2.5 mb-0 mx-0">
              Six domains, each scored 1 to 5 against the published rubric, then weighted. Final GIC score = 0.40 × AI score + 0.60 × consultant score.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="card">
              <h3>{upcoming ? "Your next session" : "Recommended consultants"}</h3>
              {upcoming ? (
                <div className="ccard">
                  <div className="avatar t">{initials(upcoming.consultant.name)}</div>
                  <div><div className="nm">{upcoming.consultant.name}</div><div className="meta">{pkTime(upcoming.start)} PKT · {upcoming.minutes} min</div></div>
                  <span className="pill green">Booked</span>
                </div>
              ) : recs.length ? (
                recs.map((c, i) => (
                  <div className="ccard" key={c.id}>
                    <div className={`avatar ${["", "t", "b"][i]}`}>{initials(c.name)}</div>
                    <div><div className="nm">{c.name}</div><div className="meta">{c.credential} · {c.city} · {c.discipline}</div></div>
                    <div className="fee"><b className="num">USD {c.fee}</b>{c.minutes} min</div>
                  </div>
                ))
              ) : (
                <p className="text-muted m-0">No consultants with open slots for your target country yet.</p>
              )}
              <Link className="btn ghost sm mt-2.5" href={upcoming ? "/candidate/sessions" : "/candidate/find"}>{upcoming ? "My sessions" : "See full panel"}</Link>
            </div>
            <div className="card navy">
              <div className="eyebrow">Where you stand</div>
              <div className="bands mt-2.5">
                <div className="band g"><small>Green</small><b>75–100</b><span className="text-[12px]">Global-ready</span></div>
                <div className="band a"><small>Amber</small><b>50–74</b><span className="text-[12px]">3–12 month plan</span></div>
                <div className="band r"><small>Red</small><b>&lt; 50</b><span className="text-[12px]">Foundation pathway</span></div>
              </div>
              <p className="text-muted text-[12px] mt-3 mb-0 mx-0">Every band comes with a written plan for how to score higher.</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
