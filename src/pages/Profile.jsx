import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogOut, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import usePortfolioSummary from "../hooks/usePortfolioSummary";
import AppearancePicker from "../components/AppearancePicker";
import { formatINR } from "../lib/format";

export default function Profile() {
  const { user, logout, deleteAccount } = useAuth();
  const { orders, sips, alerts, watchlist } = usePortfolio();
  const summary = usePortfolioSummary();
  const showToast = useToast();
  const { hash } = useLocation();

  // The menu's "Appearance" link points at #appearance; scroll there.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  const remove = async () => {
    if (!window.confirm("Delete your account and its practice portfolio? This can't be undone.")) return;
    const result = await deleteAccount();
    if (!result.ok) showToast(result.error, "warning");
  };

  const stats = [
    ["Net worth", formatINR(summary.current + summary.cash + summary.reserved)],
    ["Orders placed", orders.length],
    ["Active SIPs", sips.filter((s) => s.status === "ACTIVE").length],
    ["Price alerts", alerts.filter((a) => !a.triggeredAt).length],
    ["Watchlist", watchlist.length],
  ];

  return (
    <div className="stack-lg profile-page">
      <div className="page-title">
        <div>
          <h1>Profile</h1>
          <p>Your account and activity.</p>
        </div>
      </div>

      <section className="card profile-card">
        <span className="avatar large" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
        <div className="profile-id">
          <h2>{user.name}</h2>
          <span className="muted">
            {user.email} · member since {new Date(user.created).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </span>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Activity</h2>
        <div className="stat-grid">
          {stats.map(([label, value]) => (
            <div key={label}><span className="muted-label">{label}</span><strong className="num">{value}</strong></div>
          ))}
        </div>
      </section>

      <section className="card" id="appearance">
        <h2 className="card-title">Appearance</h2>
        <AppearancePicker />
      </section>

      <section className="card">
        <h2 className="card-title">Account</h2>
        <div className="profile-actions">
          <button type="button" className="btn btn-soft" onClick={logout}><LogOut size={16} />Sign out</button>
          <button type="button" className="btn btn-danger" onClick={remove}><Trash2 size={16} />Delete account</button>
          <Link to="/portfolio" className="btn btn-ghost">Reset or top up balance on Portfolio</Link>
        </div>
      </section>
    </div>
  );
}
