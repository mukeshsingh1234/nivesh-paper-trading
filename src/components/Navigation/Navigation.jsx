
import "./Navigation.css";

const menuItems = [
  { label: "Dashboard", id: "dashboard" },
  { label: "Stocks", id: "stocks" },
  { label: "Mutual Funds", id: "mutual-funds" },
  { label: "Portfolio", id: "portfolio" },
  { label: "Watchlist", id: "watchlist" },
  { label: "Market News", id: "market-news" },
];

function Navigation() {
  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <nav className="navigation-menu">
      {menuItems.map((item) => (
        <button
          key={item.id}
          className="navigation-item"
          onClick={() => scrollToSection(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export default Navigation;
