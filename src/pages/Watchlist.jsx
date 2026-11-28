import { Link } from "react-router-dom";
import { BellRing, Star } from "lucide-react";
import { STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import { Change, EmptyState, SectionHeader, Sparkline, StockLogo } from "../components/ui";
import { WatchButton } from "./Stocks";
import { AlertList } from "../components/PriceAlerts";
import { formatINR } from "../lib/format";

export default function Watchlist() {
  const { getQuote, getHistory } = useMarket();
  const { watchlist, alerts, clearTriggeredAlerts } = usePortfolio();
  const stocks = watchlist.map((symbol) => STOCKS.find((s) => s.symbol === symbol)).filter(Boolean);

  return (
    <div className="stack-lg">
      <div className="page-title">
        <div>
          <h1>Watchlist</h1>
          <p>Stocks you're keeping an eye on. Saved in this browser.</p>
        </div>
      </div>

      <div className="card">
        {stocks.length === 0 ? (
          <EmptyState icon={Star} title="Your watchlist is empty">
            Open any <Link to="/stocks" className="text-link">stock</Link> and tap the star to add it.
          </EmptyState>
        ) : (
          stocks.map((stock) => {
            const quote = getQuote(stock.symbol);
            return (
              <Link to={`/stocks/${stock.symbol}`} className="list-row" key={stock.symbol}>
                <StockLogo stock={stock} size={40} />
                <span className="list-row-main">
                  <strong>{stock.name}</strong>
                  <small>{stock.symbol} · {stock.sector}</small>
                </span>
                <span className="hide-sm"><Sparkline data={getHistory(stock.symbol, "1D")} /></span>
                <span className="list-row-end">
                  <strong className="num">{formatINR(quote.price)}</strong>
                  <Change amount={quote.change} pct={quote.changePct} />
                </span>
                <WatchButton symbol={stock.symbol} />
              </Link>
            );
          })
        )}
      </div>

      <section>
        <SectionHeader
          title="Price alerts"
          subtitle={alerts.length ? `${alerts.filter((a) => !a.triggeredAt).length} waiting` : undefined}
          action={alerts.some((a) => a.triggeredAt) && (
            <button type="button" className="btn btn-soft btn-sm" onClick={clearTriggeredAlerts}>Clear hit alerts</button>
          )}
        />
        <div className="card">
          {alerts.length === 0
            ? <EmptyState icon={BellRing} title="No price alerts">Set one from any stock's page and you'll get a pop-up when the price gets there.</EmptyState>
            : <AlertList />}
        </div>
      </section>
    </div>
  );
}
