// Small shared building blocks used across pages.
import { TrendingDown, TrendingUp } from "lucide-react";
import { APP_NAME } from "../config";
import { formatPct, formatSignedINR } from "../lib/format";

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--accent)" />
        <path d="M7 21.5l6-6 4 4 8-9" fill="none" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="10.5" r="2.2" fill="var(--on-accent)" />
      </svg>
      <span className="logo-text">{APP_NAME}</span>
    </span>
  );
}

export function StockLogo({ stock, size = 40 }) {
  return (
    <span
      className="stock-logo"
      style={{ background: stock.color, width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {stock.name.charAt(0)}
    </span>
  );
}

/** Coloured day change: "+₹12.40 (+0.85%)". `amount` is optional. */
export function Change({ amount, pct, icon = false, className = "" }) {
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`change ${up ? "up" : "down"} ${className}`}>
      {icon && <Icon size={15} />}
      {amount !== undefined && <span>{formatSignedINR(amount)}</span>}
      <span>{amount !== undefined ? `(${formatPct(pct)})` : formatPct(pct)}</span>
    </span>
  );
}

export function Sparkline({ data, width = 96, height = 32 }) {
  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  const points = data
    .map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`)
    .join(" ");
  const up = data.at(-1) >= data[0];
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <polyline points={points} fill="none" stroke={up ? "var(--up)" : "var(--down)"} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="section-header">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={28} />}
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Full-page message while something loads, or when it can't. */
export function Splash({ title, children }) {
  return (
    <div className="splash" role="status">
      <Logo />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
