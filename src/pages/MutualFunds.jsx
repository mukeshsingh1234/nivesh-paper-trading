import { useState } from "react";
import { Link } from "react-router-dom";
import { FUND_CATEGORIES, FUNDS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";
import { Change } from "../components/ui";
import { formatINR, formatINRWhole, formatPct, riskClass } from "../lib/format";

export default function MutualFunds() {
  const { getFund } = useMarket();
  const { funds: held } = usePortfolio();
  const [category, setCategory] = useState("All");
  const funds = FUNDS.filter((f) => category === "All" || f.category === category);

  return (
    <div className="stack-lg">
      <div className="page-title">
        <div>
          <h1>Mutual funds</h1>
          <p>Invest virtual money in sample funds. NAVs are simulated and returns are sample figures, not live data.</p>
        </div>
      </div>

      <div className="chips">
        {FUND_CATEGORIES.map((c) => (
          <button key={c} className={`chip ${category === c ? "active" : ""}`} onClick={() => setCategory(c)}>{c}</button>
        ))}
      </div>

      <div className="fund-grid">
        {funds.map((fund) => {
          const quote = getFund(fund.id);
          return (
            <Link to={`/mutual-funds/${fund.id}`} className="card fund-card linkable" key={fund.id}>
              <div className="fund-card-top">
                <span className="fund-icon">₹</span>
                {held[fund.id] ? <span className="pill invested">Invested</span> : <span className="pill">{fund.category}</span>}
              </div>
              <h3 className="fund-name">{fund.name}</h3>
              <dl className="fund-stats">
                <div><dt>NAV</dt><dd className="num">{formatINR(quote.price)}</dd></div>
                <div><dt>Today</dt><dd><Change pct={quote.changePct} /></dd></div>
                <div><dt>1Y return</dt><dd className="change up">{formatPct(fund.return1y)}</dd></div>
                <div><dt>3Y return</dt><dd className="change up">{formatPct(fund.return3y)}</dd></div>
              </dl>
              <div className="fund-card-foot">
                <span className={`risk ${riskClass(fund.risk)}`}>{fund.risk} risk</span>
                <span className="muted">Min. {formatINRWhole(fund.minSip)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
