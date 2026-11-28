import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { formatINRWhole } from "../lib/format";
import { STARTING_CASH } from "../config";

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.password !== form.confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const result = await register(form);
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle={`You'll start with ${formatINRWhole(STARTING_CASH)} of virtual money.`}
      footer={<>Already have an account? <Link to="/login" className="text-link">Sign in</Link></>}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field-label">Name</span>
          <input className="input" autoComplete="name" value={form.name} onChange={set("name")} required />
        </label>
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" autoComplete="email" value={form.email} onChange={set("email")} required />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <PasswordInput autoComplete="new-password" value={form.password} onChange={set("password")} />
          <span className="field-hint">At least 8 characters.</span>
        </label>
        <label className="field">
          <span className="field-label">Confirm password</span>
          <PasswordInput autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      </form>
    </AuthShell>
  );
}
