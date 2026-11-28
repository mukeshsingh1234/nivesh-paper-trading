import { useId, useState } from "react";
import { formatINR, formatPct } from "../lib/format";

const W = 600;
const H = 240;
const PAD = 14;

/** Responsive line + area chart with a hover crosshair. No chart library needed. */
export default function PriceChart({ data, height = 260 }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const gradientId = `grad-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  const x = (i) => (i / (data.length - 1)) * W;
  const y = (v) => PAD + (1 - (v - min) / span) * (H - PAD * 2);

  const line = data.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const up = data.at(-1) >= data[0];
  const color = up ? "var(--up)" : "var(--down)";

  const handleMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    setHoverIndex(Math.min(data.length - 1, Math.max(0, Math.round(ratio * (data.length - 1)))));
  };

  const hovered = hoverIndex !== null ? data.at(hoverIndex) : null;

  return (
    <div
      className="price-chart"
      style={{ height }}
      onMouseMove={handleMove}
      onMouseLeave={() => setHoverIndex(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" role="img" aria-label="Price chart">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={y(data[0])} y2={y(data[0])} stroke="var(--border-strong)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>

      {hovered !== null && (
        <>
          <div className="chart-crosshair" style={{ left: `${(hoverIndex / (data.length - 1)) * 100}%` }} />
          <div
            className="chart-dot"
            style={{ left: `${(hoverIndex / (data.length - 1)) * 100}%`, top: `${(y(hovered) / H) * 100}%`, background: color }}
          />
          <div className="chart-tooltip" style={{ left: `${(hoverIndex / (data.length - 1)) * 100}%` }}>
            <strong>{formatINR(hovered)}</strong>
            <span className={hovered >= data[0] ? "up" : "down"}>{formatPct(((hovered - data[0]) / data[0]) * 100)}</span>
          </div>
        </>
      )}
    </div>
  );
}
