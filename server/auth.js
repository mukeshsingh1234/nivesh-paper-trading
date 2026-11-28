import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db.js";
import { freshAccount } from "../src/lib/account.js";

// Accounts and sessions. Passwords are hashed with scrypt and a per-user salt.
// A session is a random token in an httpOnly cookie; the database stores only
// its SHA-256 hash, so a leaked database can't be used to sign in.

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const SESSION_DAYS = 30;
export const COOKIE = "nivesh_sid";

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

export const hashPassword = async (password) => {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt}$${hash.toString("hex")}`;
};

export const verifyPassword = async (password, stored) => {
  const [scheme, salt, hex] = stored.split("$");
  if (scheme !== "scrypt") return false;
  const expected = Buffer.from(hex, "hex");
  const actual = await scryptAsync(password, salt, expected.length);
  return timingSafeEqual(expected, actual);
};

const publicUser = (row) => ({ id: row.id, name: row.name, email: row.email, created: row.created_at });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns { ok, user } or { ok: false, error }. */
export const registerUser = async ({ name, email, password }) => {
  const cleanName = String(name ?? "").trim();
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  const pass = String(password ?? "");
  if (cleanName.length < 2 || cleanName.length > 60) return { ok: false, error: "Enter your name (2 to 60 characters)." };
  if (!EMAIL.test(cleanEmail) || cleanEmail.length > 200) return { ok: false, error: "Enter a valid email address." };
  if (pass.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (pass.length > 200) return { ok: false, error: "That password is too long." };
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(cleanEmail)) {
    return { ok: false, error: "An account with this email already exists. Sign in instead." };
  }

  const fresh = freshAccount();
  const row = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    password_hash: await hashPassword(pass),
    cash: fresh.cash,
    created_at: new Date().toISOString(),
  };
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO users (id, name, email, password_hash, cash, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(row.id, row.name, row.email, row.password_hash, row.cash, row.created_at);
    const watch = db.prepare("INSERT INTO watchlist (user_id, symbol, position) VALUES (?, ?, ?)");
    fresh.watchlist.forEach((symbol, i) => watch.run(row.id, symbol, i));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { ok: true, user: publicUser(row) };
};

/** Returns { ok, user } or a generic failure that doesn't reveal which emails exist. */
export const checkLogin = async ({ email, password }) => {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email ?? "").trim().toLowerCase());
  const ok = row ? await verifyPassword(String(password ?? ""), row.password_hash) : false;
  return ok ? { ok: true, user: publicUser(row) } : { ok: false, error: "Email or password is incorrect." };
};

export const createSession = (userId) => {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(sha256(token), userId, now.toISOString(), expires.toISOString());
  return { token, expires };
};

export const deleteSession = (token) => db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));

const sessionUser = (token) => {
  const row = db.prepare(`
    SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(sha256(token), new Date().toISOString());
  return row ? publicUser(row) : null;
};

export const deleteUser = (userId) => db.prepare("DELETE FROM users WHERE id = ?").run(userId);

export const purgeExpiredSessions = () =>
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(new Date().toISOString());

const readCookie = (req, name) => {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
};

export const sessionCookie = (token, expires) => ({
  name: COOKIE,
  value: token,
  options: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  },
});

/** Sets req.user and req.sessionToken when the request carries a valid session cookie. */
export const attachUser = (req, _res, next) => {
  const token = readCookie(req, COOKIE);
  req.sessionToken = token;
  req.user = token ? sessionUser(token) : null;
  next();
};

export const requireUser = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: "Please sign in." });
  next();
};
