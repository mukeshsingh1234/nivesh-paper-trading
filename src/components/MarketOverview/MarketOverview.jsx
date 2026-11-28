
import React from "react";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";
import "./MarketOverview.css";

const marketData = [
  {
    name: "NIFTY 50",
    value: "26,205.30",
    change: "+125.40",
    percentage: "+0.52%",
    positive: true
  },
  {
    name: "SENSEX",
    value: "85,231.45",
    change: "-85.20",
    percentage: "-0.11%",
    positive: false
  },
  {
    name: "BANK NIFTY",
    value: "58,420.80",
    change: "+210.60",
    percentage: "+0.38%",
    positive: true
  }
];

function MarketOverview() {
  return (
    <section className="market-overview">

      <div className="market-title">
        <div>
          <h2>Market Overview</h2>
          <p>Indian stock market indices</p>
        </div>

        <div className="demo-badge">
          <Activity size={16} />
          Demo Data
        </div>
      </div>

      <div className="market-grid">

        {marketData.map((market) => (
          <div className="market-card" key={market.name}>

            <div className="market-card-top">
              <h3>{market.name}</h3>

              <div className={
                market.positive
                  ? "market-icon positive"
                  : "market-icon negative"
              }>
                {market.positive
                  ? <TrendingUp size={20} />
                  : <TrendingDown size={20} />
                }
              </div>
            </div>

            <h2 className="market-value">
              {market.value}
            </h2>

            <div className={
              market.positive
                ? "market-change positive"
                : "market-change negative"
            }>
              <span>{market.change}</span>
              <span>({market.percentage})</span>
              <span>Today</span>
            </div>

          </div>
        ))}

      </div>

    </section>
  );
}

export default MarketOverview;
