
import {
  Home,
  TrendingUp,
  PieChart,
  Wallet,
  Star,
  User,
  Settings,
  Newspaper,
} from "lucide-react";

import "./Sidebar.css";

const menuItems = [
  { name: "Dashboard", icon: Home, id: "dashboard" },
  { name: "Stocks", icon: TrendingUp, id: "stocks" },
  { name: "Mutual Funds", icon: PieChart, id: "mutual-funds" },
  { name: "Portfolio", icon: Wallet, id: "portfolio" },
  { name: "Watchlist", icon: Star, id: "watchlist" },
  { name: "Market News", icon: Newspaper, id: "market-news" },
];

function Sidebar() {
  const handleNavigation = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-title">
        <h3>My Dashboard</h3>
      </div>

      <nav className="sidebar-menu">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className="sidebar-link"
              onClick={() => handleNavigation(item.id)}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <button className="sidebar-link">
          <User size={19} />
          <span>My Account</span>
        </button>

        <button className="sidebar-link">
          <Settings size={19} />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
