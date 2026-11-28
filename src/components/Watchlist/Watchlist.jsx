
import { useState, useEffect } from "react";
import "./Watchlist.css";

const initialStocks = [
  { id: 1, name: "Reliance Industries", symbol: "RELIANCE", price: 1285.50, change: 1.25 },
  { id: 2, name: "Tata Consultancy Services", symbol: "TCS", price: 3420.75, change: -0.65 },
  { id: 3, name: "HDFC Bank", symbol: "HDFCBANK", price: 1765.20, change: 0.85 },
  { id: 4, name: "Infosys", symbol: "INFY", price: 1540.30, change: 1.10 },
];

const availableStocks = [
  { id: 5, name: "ICICI Bank", symbol: "ICICIBANK", price: 1250.40, change: 0.75 },
  { id: 6, name: "Wipro", symbol: "WIPRO", price: 520.25, change: -0.45 },
  { id: 7, name: "ITC Limited", symbol: "ITC", price: 435.60, change: 1.35 },
  { id: 8, name: "Bharti Airtel", symbol: "BHARTIARTL", price: 1680.50, change: 0.90 },
];

function Watchlist() {
  const [stocks, setStocks] = useState(() => {
    try {
      const savedStocks = localStorage.getItem("groww-watchlist");
      return savedStocks ? JSON.parse(savedStocks) : initialStocks;
    } catch {
      return initialStocks;
    }
  });

  const [search, setSearch] = useState("");

  useEffect(() => {
    localStorage.setItem("groww-watchlist", JSON.stringify(stocks));
  }, [stocks]);

  const addStock = (stock) => {
    const alreadyExists = stocks.some((item) => item.id === stock.id);

    if (alreadyExists) {
      alert("Stock already exists in your watchlist!");
      return;
    }

    setStocks((previous) => [...previous, stock]);
  };

  const removeStock = (id) => {
    setStocks((previous) => previous.filter((stock) => stock.id !== id));
  };

  const filteredStocks = availableStocks.filter((stock) =>
    `${stock.name} ${stock.symbol}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section className="watchlist-section">
      <div className="watchlist-heading">
        <div>
          <h2>My Watchlist</h2>
          <p>Your saved favourite stocks</p>
        </div>
        <span className="watchlist-count">{stocks.length} Stocks</span>
      </div>

      <div className="watchlist-search">
        <input
          type="text"
          placeholder="Search stocks to add..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {search.trim() !== "" && (
        <div className="search-results">
          {filteredStocks.length > 0 ? (
            filteredStocks.map((stock) => (
              <div className="search-result-item" key={stock.id}>
                <div>
                  <strong>{stock.name}</strong>
                  <span>{stock.symbol}</span>
                </div>
                <button onClick={() => addStock(stock)}>+ Add</button>
              </div>
            ))
          ) : (
            <p className="no-results">No matching stocks found.</p>
          )}
        </div>
      )}

      <div className="watchlist-list">
        {stocks.length === 0 ? (
          <p className="empty-watchlist">Your watchlist is empty.</p>
        ) : (
          stocks.map((stock) => (
            <div className="watchlist-item" key={stock.id}>
              <div className="watchlist-stock-info">
                <strong>{stock.name}</strong>
                <span>{stock.symbol}</span>
              </div>

              <div className="watchlist-price">
                <strong>₹{stock.price.toLocaleString("en-IN")}</strong>
                <span className={stock.change >= 0 ? "positive" : "negative"}>
                  {stock.change > 0 ? "+" : ""}{stock.change}%
                </span>
              </div>

              <button
                className="remove-watchlist-btn"
                onClick={() => removeStock(stock.id)}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>

      <p className="watchlist-disclaimer">
        Your watchlist is saved in this browser. Prices are sample data.
      </p>
    </section>
  );
}

export default Watchlist;
