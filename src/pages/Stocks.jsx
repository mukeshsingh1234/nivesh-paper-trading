import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import { SECTORS, STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import { Change, EmptyState, Sparkline, StockLogo } from "../components/ui";
import { formatINR } from "../lib/format";

const SORTS = {
  name: { label: "Name", compare: (a, b) => a.stock.name.localeCompare(b.stock.name) },
  gainers: { label: "Top gainers", compare: (a, b) => b.quote.changePct - a.quote.changePct },
  losers: { label: "Top losers", compare: (a, b) => a.quote.changePct - b.quote.changePct },
  price: { label: "Price: high to low", compare: (a, b) => b.quote.price - a.quote.price },
};

export function WatchButton({ symbol }) {
  const { watchlist, toggleWatch } = usePortfolio();
  const on = watchlist.includes(symbol);
  return (
    <button
      className={`icon-btn star ${on ? "on" : ""}`}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggleWatch(symbol); }}
      aria-label={on ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
      aria-pressed={on}
    >
      <Star size={18} />
    </button>
  );
}

export default function Stocks() {
  const { getQuote, getHistory } = useMarket();
  const navigate = useNavigate();
  const [sector, setSector] = useState("All");
  const [sort, setSort] = useState("name");
  const [filter, setFilter] = useState("");

  const f = filter.trim().toLowerCase();
  const rows = STOCKS
    .filter((s) => sector === "All" || s.sector === sector)
    .filter((s) => !f || `${s.name} ${s.symbol}`.toLowerCase().includes(f))
    .map((stock) => ({ stock, quote: getQuote(stock.symbol) }))
    .sort(SORTS[sort].compare);

  return (
    <div className="stack-lg">
      <div className="page-title">
        <div>
          <h1>Stocks</h1>
          <p>{STOCKS.length} large Indian companies with simulated prices.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="chips">
          {SECTORS.map((s) => (
            <button key={s} className={`chip ${sector === s ? "active" : ""}`} onClick={() => setSector(s)}>{s}</button>
          ))}
        </div>
        <div className="toolbar-right">
          <input className="input" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort stocks">
            {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>

      <div className="card table-card">
        {rows.length === 0 ? (
          <EmptyState title="No stocks match">Try another sector or name.</EmptyState>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th className="hide-sm">Sector</th>
                <th className="hide-sm">Today</th>
                <th className="right">Price</th>
                <th className="right">Change</th>
                <th aria-label="Watchlist" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ stock, quote }) => (
                <tr key={stock.symbol} className="clickable" onClick={() => navigate(`/stocks/${stock.symbol}`)}>
                  <td>
                    <Link to={`/stocks/${stock.symbol}`} className="company-cell" onClick={(e) => e.stopPropagation()}>
                      <StockLogo stock={stock} size={36} />
                      <span><strong>{stock.name}</strong><small>{stock.symbol}</small></span>
                    </Link>
                  </td>
                  <td className="hide-sm muted">{stock.sector}</td>
                  <td className="hide-sm"><Sparkline data={getHistory(stock.symbol, "1D")} /></td>
                  <td className="right num strong">{formatINR(quote.price)}</td>
                  <td className="right"><Change pct={quote.changePct} /></td>
                  <td className="right"><WatchButton symbol={stock.symbol} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
