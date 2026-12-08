"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthPage, useSubmit } from "@/components/AuthForm";
import { api } from "@/lib/client";

function ResetForm() {
  const token = useSearchParams().get("token") || "";
  const [done, setDone] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async (d) => {
    if (d.password !== d.confirm) throw new Error("Passwords do not match.");
    await api("/api/auth/reset", { method: "POST", body: { token, password: d.password } });
    setDone(true);
  });
  if (done) return <p className="notice green">Password changed. <Link href="/login">Log in</Link></p>;
  return (
    <form onSubmit={onSubmit} className="stack" style={{ gap: 14, marginTop: 10 }}>
      <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" minLength={8} required /></div>
      <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" minLength={8} required /></div>
      <p className="err" role="alert">{error}</p>
      <button className="btn" disabled={busy || !token}>Set new password</button>
    </form>
  );
}

export default function Reset() {
  return (
    <AuthPage>
      <h1>Choose a new password</h1>
      <Suspense><ResetForm /></Suspense>
    </AuthPage>
  );
}
