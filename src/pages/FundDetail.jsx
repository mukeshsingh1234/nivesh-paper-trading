import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { FUNDS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import PriceChart from "../components/PriceChart";
import FundPanel from "../components/FundPanel";
import SipList from "../components/SipList";
import { Change, EmptyState } from "../components/ui";
import { RANGES } from "../config";
import { formatINR, formatINRWhole, formatPct, formatSignedINR, riskClass } from "../lib/format";

const RANGE_LABEL = { "1D": "today", "1W": "past week", "1M": "past month", "1Y": "past year", "5Y": "past 5 years" };

export default function FundDetail() {
  const { id } = useParams();
  const { getFund, getHistory } = useMarket();
  const { funds, sips } = usePortfolio();
  const [range, setRange] = useState("1Y");

  const fund = FUNDS.find((f) => f.id === id);
  if (!fund) {
    return (
      <EmptyState title="Fund not found">
        <Link to="/mutual-funds" className="text-link">Browse all funds</Link>
      </EmptyState>
    );
  }

  const quote = getFund(fund.id);
  const series = getHistory(fund.id, range);
  const rangeChange = series.at(-1) - series[0];
  const held = funds[fund.id];

  const stats = [
    ["Category", fund.category],
    ["Risk", fund.risk],
    ["1Y return (sample)", formatPct(fund.return1y)],
    ["3Y return (sample, yearly)", formatPct(fund.return3y)],
    ["Min. investment", formatINRWhole(fund.minSip)],
    ["Previous NAV", formatINR(quote.prevClose)],
  ];

  return (
    <div className="stack-lg">
      <Link to="/mutual-funds" className="back-link"><ChevronLeft size={18} />All funds</Link>

      <div className="detail-grid">
        <div className="stack-lg">
          <section className="card">
            <div className="detail-head">
              <span className="fund-icon large">₹</span>
              <div className="detail-title">
                <h1>{fund.name}</h1>
                <span className="muted">{fund.category} · Direct growth</span>
              </div>
              <span className={`risk ${riskClass(fund.risk)}`}>{fund.risk} risk</span>
            </div>

            <div className="detail-price">
              <span className="muted-label">NAV</span>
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
            <p className="chart-note">The NAV history is simulated for practice and won't match the sample returns below.</p>
          </section>

          {held && (
            <section className="card">
              <h2 className="card-title">Your investment</h2>
              <div className="stat-grid">
                <div><span className="muted-label">Units</span><strong className="num">{held.units.toFixed(3)}</strong></div>
                <div><span className="muted-label">Average NAV</span><strong className="num">{formatINR(held.avgNav)}</strong></div>
                <div><span className="muted-label">Current value</span><strong className="num">{formatINR(held.units * quote.price)}</strong></div>
                <div>
                  <span className="muted-label">Returns</span>
                  <Change
                    amount={held.units * (quote.price - held.avgNav)}
                    pct={((quote.price - held.avgNav) / held.avgNav) * 100}
                  />
                </div>
              </div>
            </section>
          )}

          {sips.some((s) => s.fundId === fund.id) && (
            <section className="card">
              <h2 className="card-title">Your SIPs</h2>
              <SipList fundId={fund.id} />
            </section>
          )}

          <section className="card">
            <h2 className="card-title">Fund details</h2>
            <div className="stat-grid">
              {stats.map(([label, value]) => (
                <div key={label}><span className="muted-label">{label}</span><strong className="num">{value}</strong></div>
              ))}
            </div>
          </section>
        </div>

        <aside className="detail-side">
          <FundPanel key={fund.id} fund={fund} nav={quote.price} />
        </aside>
      </div>
    </div>
  );
}
