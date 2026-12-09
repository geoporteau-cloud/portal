/* Horizontal funnel: each bar is a stage, with the share of the previous stage. */
export default function Funnel({ rows }) {
  const top = Math.max(1, rows[0]?.[1] || 1);
  return (
    <div className="flex flex-col gap-2">
      {rows.map(([label, n], i) => (
        <div key={label} className="grid grid-cols-[130px_minmax(0,1fr)_90px] mob:grid-cols-[150px_minmax(0,1fr)_90px] items-center gap-3 text-[13px]">
          <span>{label}</span>
          <div className="bar"><i style={{ width: `${(n / top) * 100}%` }} /></div>
          <span className="num text-right">{n}{i > 0 && rows[i - 1][1] ? <span className="text-muted"> · {Math.round((n / rows[i - 1][1]) * 100)}%</span> : null}</span>
        </div>
      ))}
    </div>
  );
}
