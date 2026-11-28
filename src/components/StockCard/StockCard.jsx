
import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import "./StockCard.css";

const stocks = [
  {
    name: "Reliance Industries",
    symbol: "RELIANCE",
    initials: "R",
    color: "#2458a6",
    price: "₹1,452.80",
    change: "+2.45%",
    positive: true
  },
  {
    name: "Tata Consultancy Services",
    symbol: "TCS",
    initials: "T",
    color: "#4b70a9",
    price: "₹3,245.60",
    change: "+1.25%",
    positive: true
  },
  {
    name: "HDFC Bank",
    symbol: "HDFCBANK",
    initials: "H",
    color: "#2867bd",
    price: "₹1,685.40",
    change: "-0.85%",
    positive: false
  },
  {
    name: "Infosys",
    symbol: "INFY",
    initials: "I",
    color: "#1475ad",
    price: "₹1,520.25",
    change: "+1.80%",
    positive: true
  },
  {
    name: "ICICI Bank",
    symbol: "ICICIBANK",
    initials: "I",
    color: "#c34c39",
    price: "₹1,295.70",
    change: "-0.45%",
    positive: false
  }
];

function StockCard() {
  return (
    <section className="stocks-section">

      <div className="stocks-heading">
        <div>
          <h2>Trending Stocks</h2>
          <p>Popular stocks in the Indian market</p>
        </div>

        <span className="stocks-count">Top 5 Stocks</span>
      </div>

      <div className="stocks-table-wrapper">
        <table className="stocks-table">

          <thead>
            <tr>
              <th>Company</th>
              <th>Price</th>
              <th>Today's Change</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {stocks.map((stock) => (
              <tr key={stock.symbol}>

                <td>
                  <div className="stock-company">
                    <div
                      className="stock-logo"
                      style={{ background: stock.color }}
                    >
                      {stock.initials}
                    </div>

                    <div>
                      <h4>{stock.name}</h4>
                      <span>{stock.symbol}</span>
                    </div>
                  </div>
                </td>

                <td className="stock-price">
                  {stock.price}
                </td>

                <td>
                  <span className={
                    stock.positive
                      ? "stock-change positive"
                      : "stock-change negative"
                  }>
                    {stock.positive
                      ? <TrendingUp size={15} />
                      : <TrendingDown size={15} />
                    }
                    {stock.change}
                  </span>
                </td>

                <td>
                  <span className="stock-demo-label">
                    Demo
                  </span>
                </td>

              </tr>
            ))}
          </tbody>

        </table>
      </div>

      <p className="stock-disclaimer">
        Sample stock prices for demonstration only. Not live market data.
      </p>

    </section>
  );
}

export default StockCard;
