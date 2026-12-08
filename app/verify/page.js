"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthPage } from "@/components/AuthForm";
import { api } from "@/lib/client";

function Verify() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState(token ? "working" : "missing");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!token) return;
    api("/api/auth/verify", { method: "POST", body: { token } })
      .then(() => setState("done"))
      .catch((e) => { setState("error"); setMsg(e.message); });
  }, [token]);
  if (state === "working") return <p className="text-muted">Verifying…</p>;
  if (state === "done") return <p className="notice green">Your email is verified. <Link href="/login">Continue</Link></p>;
  return <p className="notice red">{msg || "This link is missing its token."}</p>;
}

export default function Page() {
  return (
    <AuthPage>
      <h1>Email verification</h1>
      <Suspense><Verify /></Suspense>
    </AuthPage>
  );
}
