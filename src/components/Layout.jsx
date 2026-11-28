import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Briefcase, ChartLine, ChartPie, Compass, LogOut, Moon, Palette, Search, Star, Sun, UserRound, Wallet, WifiOff } from "lucide-react";
import { Logo, StockLogo } from "./ui";
import { STOCKS } from "../data/stocks";
import { usePortfolio } from "../context/PortfolioContext";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useMarket } from "../context/MarketContext";
import { formatINRWhole } from "../lib/format";
import { APP_NAME } from "../config";

const NAV = [
  { to: "/", label: "Explore", icon: Compass, end: true },
  { to: "/stocks", label: "Stocks", icon: ChartLine },
  { to: "/mutual-funds", label: "Mutual Funds", icon: ChartPie },
  { to: "/watchlist", label: "Watchlist", icon: Star },
  { to: "/portfolio", label: "Portfolio", icon: Briefcase },
];

function StockSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const q = query.trim().toLowerCase();
  const results = q
    ? STOCKS.filter((s) => `${s.name} ${s.symbol}`.toLowerCase().includes(q)).slice(0, 6)
    : [];

  const go = (symbol) => {
    setQuery("");
    setOpen(false);
    navigate(`/stocks/${symbol}`);
  };

  return (
    <div className="search">
      <Search size={17} className="search-icon" />
      <input
        type="search"
        placeholder="Search stocks"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => { if (e.key === "Enter" && results[0]) go(results[0].symbol); }}
        aria-label="Search stocks"
      />
      {open && q && (
        <div className="search-results">
          {results.length === 0 && <p className="search-empty">No stocks match “{query}”.</p>}
          {results.map((s) => (
            // onMouseDown runs before the input's blur closes the list.
            <button key={s.symbol} className="search-item" onMouseDown={(e) => { e.preventDefault(); go(s.symbol); }}>
              <StockLogo stock={s} size={28} />
              <span>
                <strong>{s.name}</strong>
                <small>{s.symbol}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close when clicking anywhere outside the menu or pressing Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button className="avatar" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu for ${user.name}`}>
        {user.name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <Link to="/profile" className="menu-item" role="menuitem" onClick={() => setOpen(false)}><UserRound size={16} />Profile</Link>
          <Link to="/profile#appearance" className="menu-item" role="menuitem" onClick={() => setOpen(false)}><Palette size={16} />Appearance</Link>
          <button className="menu-item" role="menuitem" onClick={logout}><LogOut size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { theme, toggleTheme } = useTheme();
  const { cash } = usePortfolio();
  const { live } = useMarket();

  return (
    <div className="app-shell">
      {!live && (
        <div className="offline-banner" role="status">
          <WifiOff size={15} />Lost connection to the server. Reconnecting… Prices and orders will catch up.
        </div>
      )}
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" aria-label={`${APP_NAME} home`}><Logo /></Link>

          <nav className="topnav">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className="topnav-link">{label}</NavLink>
            ))}
          </nav>

          <StockSearch />

          <div className="topbar-actions">
            <Link to="/portfolio" className="balance-chip" title="Virtual balance for paper trading">
              <Wallet size={16} />
              {formatINRWhole(cash)}
            </Link>
            <button className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <footer className="footer">
        {APP_NAME} is a learning project. Prices are simulated and all trades use virtual money. Nothing here is investment advice.
      </footer>

      <nav className="bottomnav">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="bottomnav-link">
            <Icon size={20} />
            <span>{label === "Mutual Funds" ? "Funds" : label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
