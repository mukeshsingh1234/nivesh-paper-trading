import { createContext, useContext, useState } from "react";
import { GUEST, accountStorageKey } from "../lib/accounts";

// Local accounts for this browser only. There is no server: users, password
// hashes and portfolios all live in localStorage. Passwords are hashed with
// PBKDF2 (Web Crypto) so they are never stored as plain text, but anyone with
// access to this browser profile can still read or wipe the data.

const USERS_KEY = "nivesh-users-v1";
const SESSION_KEY = "nivesh-session-v1";
const ITERATIONS = 150_000;

const readUsers = () => {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) ?? [];
  } catch {
    return [];
  }
};

const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));

const hashPassword = async (password, saltHex) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(bits);
};

const publicUser = ({ id, name, email, created }) => ({ id, name, email, created, guest: false });

const loadSession = () => {
  const id = localStorage.getItem(SESSION_KEY);
  if (id === GUEST.id) return GUEST;
  const user = readUsers().find((u) => u.id === id);
  return user ? publicUser(user) : null;
};

const normalizeEmail = (email) => email.trim().toLowerCase();

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession);

  const startSession = (next) => {
    localStorage.setItem(SESSION_KEY, next.id);
    setUser(next);
    return { ok: true };
  };

  /** Returns { ok, error }. */
  const register = async ({ name, email, password }) => {
    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);
    if (cleanName.length < 2) return { ok: false, error: "Enter your name (at least 2 characters)." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { ok: false, error: "Enter a valid email address." };
    if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };

    const users = readUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: "An account with this email already exists in this browser. Sign in instead." };
    }

    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const record = {
      id: crypto.randomUUID(),
      name: cleanName,
      email: cleanEmail,
      salt,
      hash: await hashPassword(password, salt),
      created: new Date().toISOString(),
    };
    localStorage.setItem(USERS_KEY, JSON.stringify([...users, record]));
    return startSession(publicUser(record));
  };

  /** Returns { ok, error }. */
  const login = async ({ email, password }) => {
    const record = readUsers().find((u) => u.email === normalizeEmail(email));
    // Same message either way, so the form doesn't reveal which emails exist.
    const fail = { ok: false, error: "Email or password is incorrect." };
    if (!record) return fail;
    if ((await hashPassword(password, record.salt)) !== record.hash) return fail;
    return startSession(publicUser(record));
  };

  const continueAsGuest = () => startSession(GUEST);

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  /** Deletes the signed-in account and its paper portfolio from this browser. */
  const deleteAccount = () => {
    if (!user || user.guest) return;
    localStorage.setItem(USERS_KEY, JSON.stringify(readUsers().filter((u) => u.id !== user.id)));
    localStorage.removeItem(accountStorageKey(user));
    logout();
  };

  return (
    <AuthContext.Provider value={{ user, register, login, continueAsGuest, logout, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
