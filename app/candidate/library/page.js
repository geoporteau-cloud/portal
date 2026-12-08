// Resource library. Replace the "#" links with the final URLs from GIC; country links must point to official sources only.
const SECTIONS = [
  {
    color: "var(--blue)", eyebrow: "Technical library", title: "Standards primers",
    items: [["AS 1170 Structural actions", "#"], ["AS 4678 Earth-retaining", "#"], ["AS 3600 Concrete", "#"], ["Austroads pavement", "#"], ["Report-writing templates", "#"]],
  },
  {
    color: "var(--gold)", eyebrow: "Professional readiness", title: "Chartership & interviews",
    items: [["CPEng pathway (Engineers Australia)", "https://www.engineersaustralia.org.au/credentials/chartered"], ["Technical English modules", "#"], ["Mock interview guide", "#"], ["Remote working practice", "#"]],
  },
  {
    color: "var(--green)", eyebrow: "Country information", title: "Australia · official links",
    items: [["Engineers Australia migration skills assessment", "https://www.engineersaustralia.org.au/migration-skills-assessment"], ["Department of Home Affairs", "https://immi.homeaffairs.gov.au/"], ["Australian Bureau of Statistics", "https://www.abs.gov.au/"], ["Labour Market Insights", "https://labourmarketinsights.gov.au/"]],
    note: true,
  },
];

export default function Library() {
  return (
    <>
      <div className="pagehead"><div><div className="eyebrow">Resource library</div><h1>Free to every registered member</h1><p>Country information links only to official government sources.</p></div></div>
      <div className="grid gap-4 grid-cols-1 mob:grid-cols-2 desk:grid-cols-3">
        {SECTIONS.map((s) => (
          <div className="card" key={s.title}>
            <div className="eyebrow" style={{ color: s.color }}>{s.eyebrow}</div>
            <h3 className="mt-1.5">{s.title}</h3>
            <div>{s.items.map(([t, href]) => <a key={t} className="chip" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{t}</a>)}</div>
            {s.note && <div className="notice red mt-3 text-[12px]">GIC does not provide immigration advice. We link to official sources only and refer migration questions to registered practitioners.</div>}
          </div>
        ))}
      </div>
    </>
  );
}
