import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { RANGES } from "../config";
import { usePortfolio } from "../context/PortfolioContext";
import PriceChart from "../components/PriceChart";
import TradePanel from "../components/TradePanel";
import PendingOrders from "../components/PendingOrders";
import PriceAlerts from "../components/PriceAlerts";
import { Change, EmptyState, StockLogo } from "../components/ui";
import { WatchButton } from "./Stocks";
import { formatINR, formatPct, formatSignedINR } from "../lib/format";

const RANGE_LABEL = { "1D": "today", "1W": "past week", "1M": "past month", "1Y": "past year", "5Y": "past 5 years" };

export default function StockDetail() {
  const { symbol } = useParams();
  const { getQuote, getHistory } = useMarket();
  const { holdings, pending } = usePortfolio();
  const [range, setRange] = useState("1D");

  const stock = STOCKS.find((s) => s.symbol === symbol?.toUpperCase());
  if (!stock) {
    return (
      <EmptyState title="Stock not found">
        <Link to="/stocks" className="text-link">Browse all stocks</Link>
      </EmptyState>
    );
  }

  const quote = getQuote(stock.symbol);
  const series = getHistory(stock.symbol, range);
  const rangeChange = series.at(-1) - series[0];
  const year = getHistory(stock.symbol, "1Y");
  const held = holdings[stock.symbol];

  const stats = [
    ["Previous close", formatINR(quote.prevClose)],
    ["Open", formatINR(quote.day[0])],
    ["Day high", formatINR(Math.max(...quote.day))],
    ["Day low", formatINR(Math.min(...quote.day))],
    ["52-week high", formatINR(Math.max(...year))],
    ["52-week low", formatINR(Math.min(...year))],
  ];

  return (
    <div className="stack-lg">
      <Link to="/stocks" className="back-link"><ChevronLeft size={18} />All stocks</Link>

      <div className="detail-grid">
        <div className="stack-lg">
          <section className="card">
            <div className="detail-head">
              <StockLogo stock={stock} size={52} />
              <div className="detail-title">
                <h1>{stock.name}</h1>
                <span className="muted">{stock.symbol} · NSE · {stock.sector}</span>
              </div>
              <WatchButton symbol={stock.symbol} />
            </div>

            <div className="detail-price">
              <strong className="num">{formatINR(quote.price)}</strong>
              <span className={`change ${rangeChange >= 0 ? "up" : "down"}`}>
                {formatSignedINR(rangeChange)} ({formatPct((rangeChange / series[0]) * 100)}) {RANGE_LABEL[range]}
              </span>
            </div>

            <PriceChart data={series} />

            <div className="range-tabs" role="tablist" aria-label="Chart range">
              {Object.keys(RANGES).map((r) => (
                <button key={r} role="tab" aria-selected={range === r} className={`range-tab ${range === r ? "active" : ""}`} onClick={() => setRange(r)}>
                  {r}
                </button>
              ))}
            </div>
          </section>

          {held && (
            <section className="card">
              <h2 className="card-title">Your position</h2>
              <div className="stat-grid">
                <div><span className="muted-label">Shares</span><strong className="num">{held.qty}</strong></div>
                <div><span className="muted-label">Average price</span><strong className="num">{formatINR(held.avgPrice)}</strong></div>
                <div><span className="muted-label">Current value</span><strong className="num">{formatINR(held.qty * quote.price)}</strong></div>
                <div>
                  <span className="muted-label">Returns</span>
                  <Change
                    amount={held.qty * (quote.price - held.avgPrice)}
                    pct={((quote.price - held.avgPrice) / held.avgPrice) * 100}
                  />
                </div>
              </div>
            </section>
          )}

          <section className="card">
            <h2 className="card-title">Performance</h2>
            <div className="stat-grid">
              {stats.map(([label, value]) => (
                <div key={label}><span className="muted-label">{label}</span><strong className="num">{value}</strong></div>
              ))}
            </div>
          </section>
        </div>

        <aside className="detail-side stack-lg">
          <TradePanel stock={stock} price={quote.price} />
          {pending.some((p) => p.symbol === stock.symbol) && (
            <section className="card">
              <h2 className="card-title">Open orders</h2>
              <PendingOrders symbol={stock.symbol} showStock={false} />
            </section>
          )}
          <PriceAlerts stock={stock} price={quote.price} />
        </aside>
      </div>
    </div>
  );
}
