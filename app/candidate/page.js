"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, pkTime, initials } from "@/lib/client";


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
  const [as, setAs] = useState(null);
  const [pl, setPl] = useState(null);

  const loadPl = () => api("/api/placement").then(setPl).catch(() => {});

  useEffect(() => {
    api("/api/profile").then((d) => {
      setData(d);
      const q = new URLSearchParams({ country: d.profile?.targetCountry || "All countries" });
      api("/api/consultants?" + q).then((r) => setRecs(r.consultants.slice(0, 3))).catch(() => {});
    });
    api("/api/bookings").then((d) => setBookings(d.bookings)).catch(() => {});
    api("/api/assessment").then(setAs).catch(() => {});
    loadPl();
  }, []);

  if (!data) return <p className="text-muted">Loading…</p>;
  const { user, profile, completeness } = data;
  const upcoming = bookings.find((b) => b.status === "Confirmed" && new Date(b.start) > new Date());
  const raw = as?.scores.raw ?? profile?.rawScore ?? null;
  const verified = as?.scores.verified ?? null;
  const consultant = as?.scores.consultant ?? null;
  const aiDone = as ? as.domains.filter((x) => x.ai && x.score != null).length : 0;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const steps = [
    ["Register", "Account created", "done"],
    ["Build profile", `${completeness}% complete`, completeness >= 100 ? "done" : "now"],
    ["AI assessment", raw != null ? `AI score ${raw} / 100` : `${aiDone} of 4 steps`, raw != null ? "done" : "now"],
    ["Consultation", consultant != null ? "Completed" : upcoming ? pkTime(upcoming.start, { day: "numeric", month: "short" }) + " · booked" : "Not booked", consultant != null ? "done" : upcoming || raw != null ? "now" : "lock"],
    ["Verified score", verified != null ? `${verified} / 100` : "Pending", verified != null ? "done" : "lock"],
    ["Development plan", as?.plan ? (as.plan.provisional ? "Provisional" : "Ready") : "Not built", as?.plan && !as.plan.provisional ? "done" : raw != null ? "now" : "lock"],
    ["Deployment", pl?.placements.some((x) => x.stage === "Placed") ? "Placed" : pl?.placements.length ? "In progress" : pl?.qualifies ? "Open to you" : "Locked", pl?.placements.some((x) => x.stage === "Placed") ? "done" : pl?.placements.length || pl?.qualifies ? "now" : "lock"],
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
          <span className="pill gold">{verified != null ? "Verified" : raw != null ? "AI score · unverified" : "Not yet assessed"}</span>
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

        {raw == null && completeness >= 60 && <div className="notice">Your AI assessment is open: {aiDone} of 4 steps done. <Link href="/candidate/assessment">Continue the assessment</Link></div>}

        <div className="card">
          <h3>Your GIC Competency Index</h3>
          <div className="scores">
            <Donut value={raw} />
            <div className="stile"><div className="t">Raw score</div><div className="v num">{raw ?? "Pending"}</div><div className="s">AI engine · 40% weighting</div></div>
            <div className="stile"><div className="t">Verified score</div><div className="v num">{verified ?? "Pending"}</div><div className="s">{verified != null ? `${as.band} band · consultant ${consultant} / 100` : "Released once your consultant submits your scorecard"}</div></div>
            <div className="stile"><div className="t">Ongoing score</div><div className="v num">Locked</div><div className="s">Unlocks once your verified score is released</div></div>
          </div>
        </div>

        <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="card">
            <h3>Performance by domain</h3>
            {(as?.domains || []).map((x) => (
              <div key={x.key} className="flex flex-wrap items-center gap-2.5 justify-between py-2 px-0 border-b border-line text-[13px]">
                <span>{x.label}</span>
                <span className="text-muted">
                  {x.weight} pts · {x.ai ? (x.score != null ? `AI ${x.score}/5` : "AI pending") : "consultant only"}{x.consultantScore != null ? ` · consultant ${x.consultantScore}/5` : ""}
                </span>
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
            {pl && (pl.qualifies || pl.placements.length > 0) && <Internship pl={pl} reload={loadPl} />}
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

const stagePill = { Referred: "blue", Interviewing: "blue", Offer: "amber", Placed: "green", "Not placed": "red" };

/* Internship status, and the candidate's choice about sharing their profile with partner institutes. */
function Internship({ pl, reload }) {
  const [busy, setBusy] = useState(false);
  async function consent(agree) {
    setBusy(true);
    try { await api("/api/placement/consent", { method: "POST", body: { agree } }); await reload(); } finally { setBusy(false); }
  }
  return (
    <div className="card">
      <h3>Internships</h3>
      {pl.placements.map((p) => (
        <div className="ccard" key={p.id}>
          <div className="avatar g">{p.institute[0]}</div>
          <div><div className="nm">{p.institute}</div><div className="meta">{[p.role, p.place].filter(Boolean).join(" · ")}</div></div>
          <span className={`pill ${stagePill[p.stage] || ""}`}>{p.stage}</span>
        </div>
      ))}
      {pl.qualifies && !pl.consent && <p className="text-[13px] mt-0">Your verified score qualifies you for GIC's internship programme. If you agree, GIC may share your profile and verified score with partner institutes.</p>}
      {pl.qualifies && (pl.consent
        ? <p className="text-muted text-[12px] mb-0">You agreed to share your profile with partner institutes. <a href="#" onClick={(e) => { e.preventDefault(); consent(false); }}>Withdraw</a></p>
        : <button className="btn sm" disabled={busy} onClick={() => consent(true)}>I agree: share my profile</button>)}
    </div>
  );
}
