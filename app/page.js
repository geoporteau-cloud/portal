import Link from "next/link";
import Brand from "@/components/Brand";

export default function Home() {
  return (
    <>
      <header className="topbar">
        <Brand />
        <div className="right">
          <Link className="btn ghost sm" href="/login">Log in</Link>
          <Link className="btn gold sm" href="/register">Register</Link>
        </div>
      </header>
      <main className="main">
        <div className="page stack" style={{ gap: 24 }}>
          <div className="card navy" style={{ padding: "40px 32px" }}>
            <div className="eyebrow">Geoporte International Connect</div>
            <h1 style={{ fontSize: 38, maxWidth: 680, margin: "8px 0 12px" }}>Know where you stand. Get a plan to work abroad.</h1>
            <p className="muted" style={{ maxWidth: 620, fontSize: 16 }}>
              Build your profile, take the AI assessment, then meet a practising engineer from your target country for a verified GIC score and a written development plan.
            </p>
            <div className="row" style={{ marginTop: 18 }}>
              <Link className="btn gold" href="/register">Create your account</Link>
              <Link className="btn ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.3)" }} href="/login">Log in</Link>
            </div>
          </div>
          <div className="grid g3">
            {[
              ["1 · Profile", "Add your academic record and upload your documents."],
              ["2 · Assessment", "The AI engine checks documents and tests English and technical skill."],
              ["3 · Consultation", "A 60-minute session with an expert in your target country, and a verified band."],
            ].map(([t, d]) => (
              <div className="card" key={t}><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            GIC does not provide immigration advice. <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link>
          </p>
        </div>
      </main>
    </>
  );
}
