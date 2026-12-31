"use client";

import { useState } from "react";
import { api } from "@/lib/client";

/* The member's choice about sharing their profile with partner institutes. */
export default function InternshipConsent({ consent, reload }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function set(agree) {
    setBusy(true); setErr("");
    try { await api("/api/placement/consent", { method: "POST", body: { agree } }); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <>
      {consent ? (
        <p className="text-muted text-[12px] mb-0">You agreed to share your profile with partner institutes. <button type="button" className="underline text-teal" disabled={busy} onClick={() => set(false)}>Withdraw</button></p>
      ) : (
        <>
          <p className="text-[13px] mt-0">Your verified score qualifies you for GIC&apos;s internship programme. If you agree, GIC may share your profile and verified score with partner institutes.</p>
          <button className="btn sm" disabled={busy} onClick={() => set(true)}>I agree: share my profile</button>
        </>
      )}
      {err && <p className="err">{err}</p>}
    </>
  );
}
