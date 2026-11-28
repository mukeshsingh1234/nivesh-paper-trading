import { useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, Trash2 } from "lucide-react";
import { STOCKS } from "../data/stocks";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import { formatINR, formatTime } from "../lib/format";

/** Rows of price alerts. Pass `symbol` to show one stock's alerts only. */
export function AlertList({ symbol }) {
  const { alerts, removeAlert } = usePortfolio();
  const list = symbol ? alerts.filter((a) => a.symbol === symbol) : alerts;
  if (list.length === 0) return null;

  return (
    <ul className="pending-list">
      {list.map((a) => {
        const name = STOCKS.find((s) => s.symbol === a.symbol)?.name ?? a.symbol;
        return (
          <li key={a.id} className={`pending-row ${a.triggeredAt ? "triggered" : ""}`}>
            <span className={`status-tag ${a.triggeredAt ? "done" : "active"}`}>
              {a.triggeredAt ? "Hit" : a.direction === "ABOVE" ? "Above" : "Below"}
            </span>
            <span className="pending-main">
              <strong>
                {!symbol && <><Link to={`/stocks/${a.symbol}`}>{name}</Link> · </>}
                {a.direction === "ABOVE" ? "Rises to" : "Falls to"} {formatINR(a.price)}
              </strong>
              <small>
                {a.triggeredAt
                  ? `Reached ${formatINR(a.triggeredPrice)} on ${formatTime(a.triggeredAt)}`
                  : `Set ${formatTime(a.created)}`}
              </small>
            </span>
            <button type="button" className="icon-btn small" onClick={() => removeAlert(a.id)} aria-label={`Delete alert for ${a.symbol} at ${formatINR(a.price)}`} title="Delete alert">
              <Trash2 size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Card on a stock's page: set an alert and see this stock's alerts. */
export default function PriceAlerts({ stock, price }) {
  const { addAlert } = usePortfolio();
  const showToast = useToast();
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const target = Number(text);
  const hint = target > 0 && Math.abs(target - price) >= 0.01
    ? `Alerts you when the price ${target > price ? "rises" : "falls"} to ${formatINR(target)} (${(((target - price) / price) * 100).toFixed(2)}%).`
    : "Enter a price above or below the current price.";

  const submit = async (event) => {
    event.preventDefault();
    const result = await addAlert(stock.symbol, target);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setText("");
    showToast(`Alert set: ${stock.symbol} ${result.direction === "ABOVE" ? "above" : "below"} ${formatINR(target)}`, "info");
  };

  const quick = (pct) => {
    setError("");
    setText((Math.round(price * (1 + pct / 100) * 20) / 20).toFixed(2));
  };

  return (
    <section className="card">
      <h2 className="card-title with-icon"><BellRing size={17} />Price alerts</h2>
      <form className="alert-form" onSubmit={submit}>
        <input
          className="input"
          inputMode="decimal"
          placeholder={`e.g. ${formatINR(price * 1.05)}`}
          value={text}
          onChange={(e) => { setError(""); setText(e.target.value.replace(/[^0-9.]/g, "")); }}
          aria-label="Alert price in rupees"
        />
        <button type="submit" className="btn btn-primary btn-sm">Set alert</button>
      </form>
      <div className="chips quick-chips">
        {[-5, -2, 2, 5].map((p) => (
          <button key={p} type="button" className="chip" onClick={() => quick(p)}>{p > 0 ? "+" : "−"}{Math.abs(p)}%</button>
        ))}
      </div>
      <p className="field-hint">{hint}</p>
      {error && <p className="form-error">{error}</p>}
      <AlertList symbol={stock.symbol} />
    </section>
  );
}
