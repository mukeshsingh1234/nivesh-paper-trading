import { Link } from "react-router-dom";
import { ArrowUpRight, Star } from "lucide-react";
import { FUNDS, INDICES, NEWS, STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import usePortfolioSummary from "../hooks/usePortfolioSummary";
import { Change, EmptyState, SectionHeader, StockLogo } from "../components/ui";
import { formatINR, formatNumber, formatPct, formatSignedINR } from "../lib/format";

function StockRow({ stock, quote }) {
  return (
    <Link to={`/stocks/${stock.symbol}`} className="list-row">
      <StockLogo stock={stock} size={36} />
      <span className="list-row-main">
        <strong>{stock.name}</strong>
        <small>{stock.symbol}</small>
      </span>
      <span className="list-row-end">
        <strong className="num">{formatINR(quote.price)}</strong>
        <Change pct={quote.changePct} />
      </span>
    </Link>
  );
}

export default function Home() {
  const { getQuote, getIndex } = useMarket();
  const { watchlist } = usePortfolio();
  const summary = usePortfolioSummary();

  const ranked = STOCKS
    .map((stock) => ({ stock, quote: getQuote(stock.symbol) }))
    .sort((a, b) => b.quote.changePct - a.quote.changePct);
  const gainers = ranked.slice(0, 4);
  const losers = ranked.slice(-4).reverse();
  const watched = ranked.filter(({ stock }) => watchlist.includes(stock.symbol)).slice(0, 5);

  return (
    <div className="stack-xl">
      <div className="page-title">
        <div>
          <h1>Explore</h1>
          <p>Practise investing with virtual money and simulated market prices.</p>
        </div>
        <span className="live-badge"><span className="live-dot" />Simulated live</span>
      </div>

      <section className="index-grid">
        {INDICES.map((index) => {
          const q = getIndex(index.symbol);
          return (
            <div className="card index-card" key={index.symbol}>
              <span className="muted-label">{index.name}</span>
              <strong className="index-value num">{formatNumber(q.price)}</strong>
              <span className={`change ${q.change >= 0 ? "up" : "down"}`}>
                {q.change >= 0 ? "+" : "−"}{formatNumber(Math.abs(q.change))} ({formatPct(q.changePct)})
              </span>
            </div>
          );
        })}
      </section>

      <div className="home-grid">
        <div className="stack-lg">
          <div className="two-col">
            <section className="card">
              <SectionHeader title="Top gainers" subtitle="Biggest rise today" />
              {gainers.map((item) => <StockRow key={item.stock.symbol} {...item} />)}
            </section>
            <section className="card">
              <SectionHeader title="Top losers" subtitle="Biggest fall today" />
              {losers.map((item) => <StockRow key={item.stock.symbol} {...item} />)}
            </section>
          </div>

          <section>
            <SectionHeader
              title="Popular mutual funds"
              subtitle="Sample returns, for learning only"
              action={<Link to="/mutual-funds" className="text-link">View all <ArrowUpRight size={15} /></Link>}
            />
            <div className="fund-grid">
              {FUNDS.slice(0, 4).map((fund) => (
                <Link to={`/mutual-funds/${fund.id}`} className="card fund-card compact" key={fund.id}>
                  <span className="pill">{fund.category}</span>
                  <strong className="fund-name">{fund.name}</strong>
                  <span className="fund-return">
                    <span className="muted-label">1Y return</span>
                    <span className="change up">{formatPct(fund.return1y)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="stack-lg">
          <section className="card invest-card">
            <span className="muted-label">Your investments</span>
            <strong className="big-value num">{formatINR(summary.current)}</strong>
            {summary.hasInvestments ? (
              <span className={`change ${summary.pnl >= 0 ? "up" : "down"}`}>
                {formatSignedINR(summary.pnl)} ({formatPct(summary.pnlPct)}) total returns
              </span>
            ) : (
              <span className="muted">You haven't bought anything yet.</span>
            )}
            <div className="invest-card-foot">
              <span><span className="muted-label">Virtual balance</span><strong className="num">{formatINR(summary.cash)}</strong></span>
              <Link to="/portfolio" className="btn btn-primary btn-sm">Portfolio</Link>
            </div>
          </section>

          <section className="card">
            <SectionHeader
              title="Watchlist"
              action={<Link to="/watchlist" className="text-link">See all <ArrowUpRight size={15} /></Link>}
            />
            {watched.length === 0
              ? <EmptyState icon={Star} title="No stocks yet">Tap the star on any stock to add it.</EmptyState>
              : watched.map((item) => <StockRow key={item.stock.symbol} {...item} />)}
          </section>
        </aside>
      </div>

      <section>
        <SectionHeader title="Market news" subtitle="Sample headlines, not live news" />
        <div className="news-grid">
          {NEWS.map((news) => (
            <article className="card news-card" key={news.title}>
              <span className="pill">{news.category}</span>
              <h3>{news.title}</h3>
              <p>{news.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
