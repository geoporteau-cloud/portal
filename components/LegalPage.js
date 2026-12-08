import Brand from "./Brand";

export default function LegalPage({ title, children }) {
  return (
    <>
      <header className="topbar"><Brand /></header>
      <main className="main">
        <div className="page card" style={{ maxWidth: 760 }}>
          <h1 style={{ marginBottom: 12 }}>{title}</h1>
          <div className="notice" style={{ marginBottom: 16 }}>Placeholder text. Replace with the final wording supplied by GIC.</div>
          {children}
        </div>
      </main>
    </>
  );
}
