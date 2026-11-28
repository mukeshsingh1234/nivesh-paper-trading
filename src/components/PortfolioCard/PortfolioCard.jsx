
import React from "react";
import {
  Wallet,
  TrendingUp,
  IndianRupee,
  Activity
} from "lucide-react";

import "./PortfolioCard.css";

const portfolioData = [
  {
    title: "Total Investment",
    amount: "₹1,50,000",
    subtitle: "Amount invested",
    icon: Wallet,
    color: "blue"
  },
  {
    title: "Current Value",
    amount: "₹1,78,500",
    subtitle: "Present portfolio value",
    icon: IndianRupee,
    color: "purple"
  },
  {
    title: "Total Returns",
    amount: "+₹28,500",
    subtitle: "+19.00% overall returns",
    icon: TrendingUp,
    color: "green"
  },
  {
    title: "Today's P&L",
    amount: "+₹2,450",
    subtitle: "+1.39% today",
    icon: Activity,
    color: "orange"
  }
];

function PortfolioCard() {
  return (
    <section className="portfolio-section">

      <div className="portfolio-heading">
        <div>
          <h2>My Portfolio</h2>
          <p>Your investment performance at a glance</p>
        </div>

        <button className="portfolio-view-btn">
          View Portfolio
        </button>
      </div>

      <div className="portfolio-grid">

        {portfolioData.map((item) => {
          const Icon = item.icon;

          return (
            <div className="portfolio-card" key={item.title}>

              <div className="portfolio-card-top">
                <span>{item.title}</span>

                <div className={`portfolio-icon ${item.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <h3>{item.amount}</h3>

              <p>{item.subtitle}</p>

            </div>
          );
        })}

      </div>

    </section>
  );
}

export default PortfolioCard;
