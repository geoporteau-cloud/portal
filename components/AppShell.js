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
    ["/candidate/internships", "Internships"],
    ["grp", "Updates"],
    ["/candidate/notifications", "Notifications"],
    ["/candidate/messages", "Messages"],
  ],
  consultant: [
    ["grp", "Panel"],
    ["/consultant", "My queue"],
    ["/consultant/availability", "Availability"],
    ["/consultant/history", "History & payments"],
    ["/consultant/profile", "My profile"],
    ["grp", "Updates"],
    ["/consultant/notifications", "Notifications"],
    ["/consultant/messages", "Messages"],
  ],
  admin: [
    ["grp", "Programme"],
    ["/admin", "Overview"],
    ["/admin/members", "Members"],
    ["/admin/review", "Review queue"],
    ["/admin/sessions", "Sessions"],
    ["/admin/courses", "Course enrolments"],
    ["grp", "Network"],
    ["/admin/consultants", "Consultant panel"],
    ["/admin/institutes", "Institutes"],
    ["/admin/opportunities", "Internship opportunities"],
    ["/admin/internships", "Internship pipeline"],
    ["/admin/library", "Resource library"],
    ["grp", "Insight"],
    ["/admin/reports", "Reports"],
    ["/admin/activity", "Activity log"],
    ["grp", "Updates"],
    ["/admin/notifications", "Notifications"],
    ["/admin/messages", "Messages"],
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
    const load = () => api("/api/me").then(setMe).catch(() => {});
    load();
    // Fired after messages or notifications are read, so the badges stay right.
    window.addEventListener("gic:read", load);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 30000);
    return () => { window.removeEventListener("gic:read", load); clearInterval(timer); };
  }, [path]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const links = NAV[role];
  const isCurrent = (href) => (href === `/${role}` ? path === href : path.startsWith(href));
  const badge = (href) => {
    const n = href.endsWith("/messages") ? me?.unread : href.endsWith("/notifications") ? me?.notes : 0;
    return n ? <span className="chat-count">{n}</span> : null;
  };

  return (
    <MeContext.Provider value={me}>
      <header className="topbar">
        <Brand />
        <div className="right">
          <Link href={`/${role}/notifications`} className="btn ghost sm" aria-label={`Notifications, ${me?.notes || 0} unread`}>Notifications{me?.notes ? <span className="chat-count ml-1.5 inline-grid">{me.notes}</span> : null}</Link>
          <span className="pill gold max-mob:hidden">{LABEL[role]}</span>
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
              <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>{label} {badge(href)}</Link>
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
