import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import { formatINR, formatTime } from "../lib/format";

/** Open limit orders with a cancel button. Pass `symbol` to show one stock's orders only. */
export default function PendingOrders({ symbol, showStock = true }) {
  const { pending, cancelPending } = usePortfolio();
  const { getQuote } = useMarket();
  const showToast = useToast();
  const list = symbol ? pending.filter((p) => p.symbol === symbol) : pending;

  if (list.length === 0) return null;

  const cancel = async (order) => {
    if (!(await cancelPending(order.id)).ok) return;
    showToast(`Cancelled limit ${order.side === "BUY" ? "buy" : "sell"} for ${order.qty} ${order.symbol}`);
  };

  return (
    <ul className="pending-list">
      {list.map((o) => {
        const price = getQuote(o.symbol)?.price ?? 0;
        const gap = ((o.limit - price) / price) * 100;
        return (
          <li key={o.id} className="pending-row">
            <span className={`side-tag ${o.side === "BUY" ? "buy" : "sell"}`}>{o.side}</span>
            <span className="pending-main">
              <strong>
                {o.qty} × {showStock
                  ? <Link to={`/stocks/${o.symbol}`}>{STOCKS.find((s) => s.symbol === o.symbol)?.name ?? o.symbol}</Link>
                  : o.symbol}
              </strong>
              <small>
                Limit {formatINR(o.limit)} · {Math.abs(gap).toFixed(2)}% {gap >= 0 ? "above" : "below"} market · {formatTime(o.time)}
              </small>
            </span>
            <button type="button" className="icon-btn small" onClick={() => cancel(o)} aria-label={`Cancel ${o.side.toLowerCase()} order for ${o.qty} ${o.symbol}`} title="Cancel order">
              <X size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
