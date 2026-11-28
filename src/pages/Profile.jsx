import { Link } from "react-router-dom";
import { LogOut, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePortfolio } from "../context/PortfolioContext";
import usePortfolioSummary from "../hooks/usePortfolioSummary";
import { formatINR } from "../lib/format";

export default function Profile() {
  const { user, logout, deleteAccount } = useAuth();
  const { orders, sips, alerts, watchlist } = usePortfolio();
  const summary = usePortfolioSummary();

  const remove = () => {
    if (window.confirm("Delete your account and its practice portfolio from this browser? This can't be undone.")) {
      deleteAccount();
    }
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
          <p>Your account in this browser.</p>
        </div>
      </div>

      <section className="card profile-card">
        <span className="avatar large" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
        <div className="profile-id">
          <h2>{user.name}</h2>
          <span className="muted">
            {user.guest
              ? "Guest account: saved in this browser without a sign-in."
              : <>{user.email} · member since {new Date(user.created).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</>}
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

      {user.guest && (
        <section className="card callout">
          <UserPlus size={20} />
          <div>
            <strong>Want a portfolio of your own?</strong>
            <p className="muted">
              Sign out and create an account. It starts with a fresh balance; this guest portfolio stays here
              for whenever you continue as guest.
            </p>
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="card-title">Account</h2>
        <div className="profile-actions">
          <button type="button" className="btn btn-soft" onClick={logout}><LogOut size={16} />Sign out</button>
          {!user.guest && (
            <button type="button" className="btn btn-danger" onClick={remove}><Trash2 size={16} />Delete account</button>
          )}
          <Link to="/portfolio" className="btn btn-ghost">Reset or top up balance on Portfolio</Link>
        </div>
      </section>
    </div>
  );
}
