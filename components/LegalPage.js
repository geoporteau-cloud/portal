import Brand from "./Brand";

export default function LegalPage({ title, children }) {
  return (
    <>
      <header className="topbar"><Brand /></header>
      <main className="main">
        <div className="page card max-w-190">
          <h1 className="mb-3">{title}</h1>
          <div className="notice mb-4">Draft wording, awaiting review and approval by GIC.</div>
          {children}
        </div>
      </main>
    </>
  );
}
