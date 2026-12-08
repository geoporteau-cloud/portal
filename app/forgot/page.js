"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthPage, useSubmit } from "@/components/AuthForm";
import { api } from "@/lib/client";

export default function Forgot() {
  const [sent, setSent] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async (d) => {
    await api("/api/auth/forgot", { method: "POST", body: d });
    setSent(true);
  });
  return (
    <AuthPage>
      <h1>Reset your password</h1>
      {sent ? (
        <p className="notice green">If an account exists for that email, a reset link is on its way. It expires in 1 hour.</p>
      ) : (
        <form onSubmit={onSubmit} className="stack" style={{ gap: 14, marginTop: 10 }}>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <p className="err" role="alert">{error}</p>
          <button className="btn" disabled={busy}>Send reset link</button>
        </form>
      )}
      <p style={{ fontSize: 13 }}><Link href="/login">Back to log in</Link></p>
    </AuthPage>
  );
}
