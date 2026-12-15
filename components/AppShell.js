"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, createContext, useContext } from "react";
import Brand from "./Brand";
import { api } from "@/lib/client";

const NAV = {
  candidate: [
    ["grp", "Member"],
    ["/candidate", "Dashboard"],
    ["/candidate/profile", "My profile"],
    ["/candidate/assessment", "AI assessment"],
    ["/candidate/find", "Find a consultant"],
    ["/candidate/sessions", "My sessions"],
    ["grp", "Learn"],
    ["/candidate/plan", "Training plan"],
    ["/candidate/courses", "Courses"],
    ["/candidate/library", "Resource library"],
    ["/candidate/messages", "Messages"],
  ],
  consultant: [
    ["grp", "Panel"],
    ["/consultant", "My queue"],
    ["/consultant/availability", "Availability"],
    ["/consultant/profile", "My profile"],
    ["/consultant/messages", "Messages"],
  ],
  admin: [
    ["grp", "Programme"],
    ["/admin", "Overview"],
    ["/admin/members", "Members"],
    ["/admin/review", "Review queue"],
    ["grp", "Network"],
    ["/admin/consultants", "Consultant panel"],
    ["/admin/institutes", "Institutes"],
    ["/admin/internships", "Internship pipeline"],
    ["grp", "Insight"],
    ["/admin/reports", "Reports"],
  ],
};
const LABEL = { candidate: "Member", consultant: "Consultant", admin: "GIC Admin" };

const MeContext = createContext(null);
export const useMe = () => useContext(MeContext);

export default function AppShell({ role, children }) {
  const path = usePathname();
  const router = useRouter();
  const [me, setMe] = useState(null);

  useEffect(() => {
    api("/api/me").then(setMe).catch(() => {});
  }, [path]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const links = NAV[role];
  const isCurrent = (href) => (href === `/${role}` ? path === href : path.startsWith(href));
  const badge = (href) => (href.endsWith("/messages") && me?.unread ? <span className="pill blue">{me.unread}</span> : null);

  return (
    <MeContext.Provider value={me}>
      <header className="topbar">
        <Brand />
        <div className="right">
          <span className="pill gold">{LABEL[role]}</span>
          <button className="btn ghost sm" onClick={logout}>Log out</button>
        </div>
      </header>
      <div className="shell">
        <nav className="side" aria-label="Sections">
          <div className="who">
            <b>{me?.user?.name || "…"}</b>
            <span>{role === "candidate" ? me?.user?.memberId || "" : LABEL[role]}</span>
          </div>
          {links.map(([href, label]) =>
            href === "grp" ? (
              <div key={label} className="grp">{label}</div>
            ) : (
              <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>
                {label}
                {badge(href)}
              </Link>
            )
          )}
        </nav>
        <main className="main">
          <div className="mobile-nav">
            {links.filter(([h]) => h !== "grp").map(([href, label]) => (
              <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>{label}</Link>
            ))}
          </div>
          {me?.user && !me.user.emailVerified && <VerifyBanner />}
          <div className="page">{children}</div>
        </main>
      </div>
    </MeContext.Provider>
  );
}

function VerifyBanner() {
  const [sent, setSent] = useState(false);
  return (
    <div className="notice max-w-295 mt-0 mb-4 mx-auto">
      Please verify your email address. Check your inbox for the link.{" "}
      {sent ? <b>Sent again.</b> : <a href="#" onClick={(e) => { e.preventDefault(); api("/api/auth/verify", { method: "PUT" }).then(() => setSent(true)); }}>Resend email</a>}
    </div>
  );
}
