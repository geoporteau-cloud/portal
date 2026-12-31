import { inZone } from "@/lib/time";

/* A record's audit trail: who did what, when and why. */
export default function History({ items, timeZone, label = "History" }) {
  if (!items?.length) return null;
  return (
    <details className="text-[12px] mt-1.5">
      <summary className="cursor-pointer text-muted">{label} ({items.length})</summary>
      {[...items].reverse().map((h, i) => (
        <div key={i} className="py-0.5"><span className="text-muted">{inZone(h.at, timeZone)}</span> · {h.by} · <b>{h.action}</b>{h.note && `: ${h.note}`}</div>
      ))}
    </details>
  );
}
