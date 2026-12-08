"use client";

import { useState } from "react";
import Brand from "./Brand";

export function AuthPage({ children }) {
  return (
    <>
      <header className="topbar"><Brand /></header>
      <div className="auth"><div className="card">{children}</div></div>
    </>
  );
}

/* Runs an async submit, tracking busy and error state. */
export function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await fn(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, onSubmit };
}
