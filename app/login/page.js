"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthPage, useSubmit } from "@/components/AuthForm";
import { api } from "@/lib/client";

function LoginForm() {
  const params = useSearchParams();
  const { busy, error, onSubmit } = useSubmit(async (d) => {
    const { role } = await api("/api/auth/login", { method: "POST", body: d });
    const next = params.get("next");
    window.location.href = next && next.startsWith(`/${role}`) ? next : `/${role}`;
  });
  return (
    <form onSubmit={onSubmit} className="stack" style={{ gap: 14 }}>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <p className="err" role="alert">{error}</p>
      <button className="btn" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <div className="row" style={{ justifyContent: "space-between", fontSize: 13 }}>
        <Link href="/forgot">Forgot password?</Link>
        <Link href="/register">Create an account</Link>
      </div>
    </form>
  );
}

export default function Login() {
  return (
    <AuthPage>
      <div className="eyebrow">Welcome back</div>
      <h1>Log in to GIC</h1>
      <p className="muted" style={{ marginTop: 0 }}>Candidates, consultants and GIC staff all log in here.</p>
      <Suspense><LoginForm /></Suspense>
    </AuthPage>
  );
}
