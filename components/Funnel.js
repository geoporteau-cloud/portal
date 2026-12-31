import Link from "next/link";

/* Horizontal funnel: each bar is a stage and opens its members. The percentage is the share of registered members, because stages can be done in any order. `query` keeps the page's filters. */
export default function Funnel({ rows, query = {} }) {
  const top = Math.max(1, rows[0]?.[1] || 1);
  return (
    <div className="flex flex-col gap-2">
      {rows.map(([label, n, key], i) => (
        <div key={label} className="grid grid-cols-[130px_minmax(0,1fr)_90px] mob:grid-cols-[150px_minmax(0,1fr)_90px] items-center gap-3 text-[13px]">
          {query.stage ? <span>{label}</span> : <Link href={`/admin/members?${new URLSearchParams({ ...query, ...(key ? { stage: key } : {}) })}`}>{label}</Link>}
          <div className="bar"><i style={{ width: `${(n / top) * 100}%` }} /></div>
          <span className="num text-right">{n}{i > 0 && rows[0][1] ? <span className="text-muted"> · {Math.round((n / rows[0][1]) * 100)}%</span> : null}</span>
        </div>
      ))}
    </div>
  );
}
