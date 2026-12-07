import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { DEMO_USER, IS_DEMO } from "../demo/backend";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const result = await login({ email, password });
    // On success the router moves to the app, so only failures need handling here.
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Welcome back to your practice portfolio."
      footer={<>New here? <Link to="/register" className="text-link">Create an account</Link></>}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} required />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        {IS_DEMO && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const result = await login({ email: DEMO_USER.email, password: DEMO_USER.password });
                if (!result.ok) { setError(result.error); setBusy(false); }
              }}
            >
              Try the demo account
            </button>
            <p className="field-label" style={{ textAlign: "center" }}>
              Live demo: everything runs in your browser with virtual money. Demo login {DEMO_USER.email} / {DEMO_USER.password}
            </p>
          </>
        )}
      </form>
    </AuthShell>
  );
}
