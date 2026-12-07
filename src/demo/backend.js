// Demo mode for the live demo on GitHub Pages, where the Node server is not running.
// It answers the app's /api calls and its /api/stream event stream inside the
// browser, so the whole app works without a server. The trading rules are the
// server's own (server/actions.js and src/lib); accounts are kept in this
// browser's localStorage. On localhost the real server is used as before.

import { actions } from "../../server/actions.js";
import { FUNDS } from "../data/stocks.js";
import { applyAlertHits, applyFills, findAlertHits, findFills, freshAccount, newOrder } from "../lib/account.js";
import { processDueSips, todayKey } from "../lib/sip.js";
import { market } from "./market.js";

export const IS_DEMO = !["localhost", "127.0.0.1"].includes(window.location.hostname);
export const DEMO_USER = { name: "Demo Investor", email: "demo@nivesh.app", password: "demo12345" };

const USERS_KEY = "nivesh-demo-users";
const SESSION_KEY = "nivesh-demo-session";
const accountKey = (id) => `nivesh-demo-account-${id}`;
const HISTORY_LIMIT = 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

// ---------- storage ----------
const read = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};

const sha256 = async (text) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

const users = () => read(USERS_KEY, []);
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, created: u.created });
const currentUser = () => {
  const id = read(SESSION_KEY, null);
  return id ? users().find((u) => u.id === id) ?? null : null;
};

const loadAccount = (id) => read(accountKey(id), null) ?? freshAccount();

/** Same contract as server/store.js updateAccount: fn gets the account with no history. */
const updateAccount = (id, fn, { resetHistory = false } = {}) => {
  const stored = loadAccount(id);
  const result = fn({ ...stored, orders: [] });
  if (!result.ok) return result;
  const history = resetHistory ? [] : stored.orders;
  const acc = { ...result.acc, orders: [...result.acc.orders, ...history].slice(0, HISTORY_LIMIT) };
  write(accountKey(id), acc);
  return { ...result, acc };
};

async function createUser({ name, email, password }) {
  const cleanName = String(name ?? "").trim();
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  const pass = String(password ?? "");
  if (cleanName.length < 2 || cleanName.length > 60) return { ok: false, error: "Enter your name (2 to 60 characters)." };
  if (!EMAIL.test(cleanEmail) || cleanEmail.length > 200) return { ok: false, error: "Enter a valid email address." };
  if (pass.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (pass.length > 200) return { ok: false, error: "That password is too long." };
  const list = users();
  if (list.some((u) => u.email === cleanEmail)) {
    return { ok: false, error: "An account with this email already exists. Sign in instead." };
  }
  const user = { id: crypto.randomUUID(), name: cleanName, email: cleanEmail, hash: await sha256(pass), created: new Date().toISOString() };
  write(USERS_KEY, [...list, user]);
  write(accountKey(user.id), freshAccount());
  return { ok: true, user };
}

// The demo account exists from the start, so visitors can sign in with one click.
const ensureDemoUser = async () => {
  if (!users().some((u) => u.email === DEMO_USER.email)) await createUser(DEMO_USER);
};

// ---------- event stream ----------
const streams = new Set();

class DemoEventSource extends EventTarget {
  constructor() {
    super();
    this.readyState = 1;
    streams.add(this);
    setTimeout(() => this.dispatchEvent(new Event("open")), 0);
  }
  close() {
    this.readyState = 2;
    streams.delete(this);
  }
}
const emit = (type, data) => {
  for (const s of streams) s.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) }));
};
const notice = (message, kind = "success") => emit("notice", { message, kind });

// ---------- background engine (limit fills, alerts, SIPs), as in server/engine.js ----------
const fundName = (id) => FUNDS.find((f) => f.id === id)?.name ?? id;

market.onTick((quotes) => {
  emit("prices", { ...market.latest(), t: Date.now() });
  const user = currentUser();
  if (!user) return;
  const acc = loadAccount(user.id);
  const fills = findFills(acc.pending, quotes.stocks);
  const hits = findAlertHits(acc.alerts, quotes.stocks);
  if (fills.length === 0 && hits.length === 0) return;
  const result = updateAccount(user.id, (current) => ({ ok: true, acc: applyAlertHits(applyFills(current, fills), hits) }));
  for (const { order, price } of fills) {
    notice(`Limit ${order.side === "BUY" ? "buy" : "sell"} filled: ${order.qty} ${order.symbol} at ${inr.format(price)}`);
  }
  for (const { alert, price } of hits) {
    notice(`${alert.symbol} is ${alert.direction === "ABOVE" ? "above" : "below"} ${inr.format(alert.price)}, now ${inr.format(price)}`, "info");
  }
  emit("account", result.acc);
});

const checkSips = () => {
  const user = currentUser();
  if (!user) return;
  let events = [];
  const result = updateAccount(user.id, (acc) => {
    const out = processDueSips(acc, todayKey(), market.fundNav, newOrder);
    events = out.events;
    return { ok: true, acc: out.acc };
  });
  for (const e of events) {
    notice(
      e.type === "paid"
        ? `SIP paid: ${inr.format(e.sip.amount)} into ${fundName(e.sip.fundId)}`
        : `SIP skipped: not enough balance for ${inr.format(e.sip.amount)} into ${fundName(e.sip.fundId)}`,
      e.type === "paid" ? "success" : "warning",
    );
  }
  if (events.length) emit("account", result.acc);
};

// ---------- API routes, as in server/index.js ----------
const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const ACTION_OPTIONS = { resetAccount: { resetHistory: true } };

async function route(path, method, body) {
  await ensureDemoUser();
  const user = currentUser();

  if (path === "/api/health") return json(200, { ok: true });
  if (path === "/api/market") return json(200, market.snapshot());
  if (path === "/api/auth/me") return json(200, { user: user ? publicUser(user) : null });

  if (path === "/api/auth/register" && method === "POST") {
    const result = await createUser(body);
    if (!result.ok) return json(400, { error: result.error });
    write(SESSION_KEY, result.user.id);
    return json(200, { user: publicUser(result.user) });
  }
  if (path === "/api/auth/login" && method === "POST") {
    const found = users().find((u) => u.email === String(body.email ?? "").trim().toLowerCase());
    if (!found || found.hash !== (await sha256(String(body.password ?? "")))) {
      return json(401, { error: "Email or password is incorrect." });
    }
    write(SESSION_KEY, found.id);
    checkSips();
    return json(200, { user: publicUser(found) });
  }
  if (path === "/api/auth/logout" && method === "POST") {
    write(SESSION_KEY, null);
    return json(200, { ok: true });
  }

  if (!user) return json(401, { error: "Please sign in." });

  if (path === "/api/auth/account" && method === "DELETE") {
    write(USERS_KEY, users().filter((u) => u.id !== user.id));
    try { localStorage.removeItem(accountKey(user.id)); } catch { /* ignore */ }
    write(SESSION_KEY, null);
    return json(200, { ok: true });
  }
  if (path === "/api/account" && method === "GET") return json(200, { account: loadAccount(user.id) });

  const m = path.match(/^\/api\/account\/([A-Za-z]+)$/);
  if (m && method === "POST") {
    const action = Object.hasOwn(actions, m[1]) ? actions[m[1]] : null;
    if (!action) return json(404, { error: "Unknown action." });
    const result = updateAccount(user.id, (acc) => action(acc, body), ACTION_OPTIONS[m[1]]);
    if (!result.ok) return json(400, { error: result.error });
    const { ok: _ok, acc, ...extra } = result;
    return json(200, { ...extra, account: acc });
  }

  return json(404, { error: "Not found." });
}

if (IS_DEMO) {
  market.start();
  setInterval(checkSips, 30_000);

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url.startsWith("/api")) return realFetch(input, init);
    let body = {};
    try { body = init.body ? JSON.parse(init.body) : {}; } catch { /* not JSON */ }
    await new Promise((r) => setTimeout(r, 120)); // feel like a network call
    return route(new URL(url, window.location.origin).pathname, (init.method || "GET").toUpperCase(), body);
  };

  const RealEventSource = window.EventSource;
  window.EventSource = function EventSource(url, options) {
    return String(url).startsWith("/api/stream") ? new DemoEventSource() : new RealEventSource(url, options);
  };
}
