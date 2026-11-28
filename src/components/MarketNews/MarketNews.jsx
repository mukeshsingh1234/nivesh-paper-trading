
import "./MarketNews.css";

const newsItems = [
  {
    category: "Market Update",
    title: "Indian stock market watches global economic trends",
    description: "Follow important developments affecting the Indian stock market.",
    date: "Today",
  },
  {
    category: "Stocks",
    title: "Banking stocks remain in investor focus",
    description: "Banking sector trends and performance overview.",
    date: "Today",
  },
  {
    category: "Economy",
    title: "Investors track inflation and interest rate updates",
    description: "Economic indicators can influence market sentiment.",
    date: "Today",
  },
];

function MarketNews() {
  return (
    <section className="market-news-section">
      <div className="market-news-heading">
        <div>
          <h2>Market News</h2>
          <p>Stay updated with market highlights</p>
        </div>
        <span className="news-label">DEMO NEWS</span>
      </div>

      <div className="news-list">
        {newsItems.map((news, index) => (
          <article className="news-item" key={index}>
            <div className="news-category">{news.category}</div>
            <h3>{news.title}</h3>
            <p>{news.description}</p>
            <span className="news-date">{news.date}</span>
          </article>
        ))}
      </div>

      <p className="news-disclaimer">
        Demonstration headlines only. These are not live news reports.
      </p>
    </section>
  );
}

export default MarketNews;
