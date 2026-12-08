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
        <div className="page flex flex-col gap-6">
          <div className="card navy py-10 px-8">
            <div className="eyebrow">Geoporte International Connect</div>
            <h1 className="text-[38px] max-w-170 mt-2 mb-3 mx-0">Know where you stand. Get a plan to work abroad.</h1>
            <p className="text-muted max-w-155 text-[16px]">
              Build your profile, take the AI assessment, then meet a practising engineer from your target country for a verified GIC score and a written development plan.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-4.5">
              <Link className="btn gold" href="/register">Create your account</Link>
              <Link className="btn ghost text-white border-white/30" href="/login">Log in</Link>
            </div>
          </div>
          <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3">
            {[
              ["1 · Profile", "Add your academic record and upload your documents."],
              ["2 · Assessment", "The AI engine checks documents and tests English and technical skill."],
              ["3 · Consultation", "A 60-minute session with an expert in your target country, and a verified band."],
            ].map(([t, d]) => (
              <div className="card" key={t}><h3>{t}</h3><p className="text-muted m-0">{d}</p></div>
            ))}
          </div>
          <p className="text-muted text-[12px]">
            GIC does not provide immigration advice. <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link>
          </p>
        </div>
      </main>
    </>
  );
}
