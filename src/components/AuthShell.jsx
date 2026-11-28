import { Link } from "react-router-dom";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { Logo } from "./ui";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatINRWhole } from "../lib/format";
import { APP_NAME, STARTING_CASH } from "../config";

/** Shared frame for the login and register pages. */
export default function AuthShell({ title, subtitle, children, footer }) {
  const { theme, toggleTheme } = useTheme();
  const { continueAsGuest } = useAuth();

  return (
    <div className="auth-page">
      <header className="auth-top">
        <Link to="/login" aria-label={`${APP_NAME} home`}><Logo /></Link>
        <button className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <main className="auth-main">
        <section className="auth-intro">
          <h1>Learn to invest without risking a rupee.</h1>
          <p>
            Start with {formatINRWhole(STARTING_CASH)} of virtual money. Trade Indian stocks at simulated
            live prices, set limit orders and alerts, and run monthly SIPs in sample mutual funds.
          </p>
          <ul className="auth-points">
            <li>Paper trading only: no real money, no real orders</li>
            <li>Separate practice portfolio for each account</li>
            <li>Light and dark themes</li>
          </ul>
        </section>

        <section className="card auth-card">
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          <div className="auth-divider"><span>or</span></div>
          <button type="button" className="btn btn-soft btn-block" onClick={continueAsGuest}>Continue as guest</button>
          {footer && <p className="auth-footer">{footer}</p>}
          <p className="auth-note">
            <ShieldCheck size={15} />
            Accounts are stored only in this browser. Passwords are hashed, never saved as plain text,
            but this is a practice app: don't reuse a password you use elsewhere.
          </p>
        </section>
      </main>
    </div>
  );
}
