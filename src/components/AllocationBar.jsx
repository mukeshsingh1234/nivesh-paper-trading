import { useState } from "react";
import { formatINR } from "../lib/format";
import { GROUPS } from "../lib/allocation";


/**
 * Tall segmented bar: one whole (everything you own, cash included) split into groups.
 * `values` maps group key -> rupees. Groups at zero draw nothing.
 */
export default function AllocationBar({ values }) {
  const [active, setActive] = useState(null);
  const total = Object.values(values).reduce((sum, v) => sum + v, 0);
  const parts = GROUPS
    .map((g, i) => ({ ...g, slot: i + 1, value: values[g.key] ?? 0 }))
    .filter((p) => p.value > 0.005)
    .map((p) => ({ ...p, share: total ? (p.value / total) * 100 : 0 }));

  if (total <= 0) return null;

  const describe = (p) => `${p.label}: ${formatINR(p.value)}, ${p.share.toFixed(1)}%`;
  const current = parts.find((p) => p.key === active);
  const tooltipLeft = current
    ? parts.slice(0, parts.indexOf(current)).reduce((s, p) => s + p.share, 0) + current.share / 2
    : 0;

  return (
    <figure className="allocation">
      <div className="allocation-track" role="img" aria-label={`Allocation. ${parts.map(describe).join("; ")}.`}>
        {parts.map((p) => (
          <span
            key={p.key}
            className={`allocation-part ${active && active !== p.key ? "dim" : ""}`}
            style={{ flexGrow: p.value, background: `var(--series-${p.slot})` }}
            tabIndex={0}
            aria-label={describe(p)}
            onMouseEnter={() => setActive(p.key)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(p.key)}
            onBlur={() => setActive(null)}
          />
        ))}
        {current && (
          <div className="allocation-tooltip" style={{ left: `${Math.min(88, Math.max(12, tooltipLeft))}%` }}>
            <strong>{current.label}</strong>
            <span>{formatINR(current.value)} · {current.share.toFixed(1)}%</span>
          </div>
        )}
      </div>

      <ul className="allocation-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="swatch" style={{ background: `var(--series-${p.slot})` }} aria-hidden="true" />
            <span className="legend-name">{p.label}</span>
            <span className="legend-share num">{p.share.toFixed(1)}%</span>
            <span className="legend-value num">{formatINR(p.value)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
