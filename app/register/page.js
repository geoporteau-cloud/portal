"use client";

import Link from "next/link";
import { AuthPage, useSubmit } from "@/components/AuthForm";
import { api } from "@/lib/client";
import { DISCIPLINES, COUNTRIES } from "@/lib/options";

export default function Register() {
  const { busy, error, onSubmit } = useSubmit(async (d) => {
    if (d.password !== d.confirm) throw new Error("Passwords do not match.");
    if (!d.agree) throw new Error("Please accept the Terms and Privacy Policy.");
    await api("/api/auth/register", { method: "POST", body: { name: d.name, email: d.email, password: d.password, discipline: d.discipline, targetCountry: d.targetCountry } });
    window.location.href = "/candidate/profile";
  });
  return (
    <AuthPage>
      <div className="eyebrow">Join the founding cohort</div>
      <h1>Create your GIC account</h1>
      <p className="muted" style={{ marginTop: 0 }}>For engineers who want a verified score and a plan to work abroad.</p>
      <form onSubmit={onSubmit} className="stack" style={{ gap: 14 }}>
        <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" required /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="grid g2" style={{ gap: 12 }}>
          <div className="field"><label htmlFor="discipline">Discipline</label><select id="discipline" name="discipline">{DISCIPLINES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="targetCountry">Target country</label><select id="targetCountry" name="targetCountry">{COUNTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required /></div>
        <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" minLength={8} autoComplete="new-password" required /></div>
        <label className="row" style={{ fontSize: 13, alignItems: "flex-start", flexWrap: "nowrap" }}>
          <input type="checkbox" name="agree" style={{ marginTop: 3 }} />
          <span>I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>, and consent to my documents being checked.</span>
        </label>
        <p className="err" role="alert">{error}</p>
        <button className="btn gold" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        <p style={{ fontSize: 13, margin: 0 }}>Already registered? <Link href="/login">Log in</Link></p>
      </form>
    </AuthPage>
  );
}
