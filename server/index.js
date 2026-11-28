import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { actions } from "./actions.js";
import {
  attachUser,
  checkLogin,
  COOKIE,
  createSession,
  deleteSession,
  deleteUser,
  purgeExpiredSessions,
  registerUser,
  requireUser,
  sessionCookie,
} from "./auth.js";
import { mountDevtools } from "./devtools.js";
import { engine } from "./engine.js";
import { market } from "./market.js";
import { loadAccount, updateAccount } from "./store.js";
import { stream } from "./stream.js";

const PORT = Number(process.env.PORT ?? 4000);
const here = dirname(fileURLToPath(import.meta.url));
const DIST = join(here, "..", "dist");

const app = express();
app.disable("x-powered-by");
// Take the visitor's address from X-Forwarded-For only when it was set by a proxy we
// trust, so rate limits count per visitor. By default that's a proxy on this machine
// (a tunnel); hosts like Render set TRUST_PROXY=1 for their one load balancer.
const trustProxy = process.env.TRUST_PROXY;
app.set("trust proxy", trustProxy ? (/^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy) : "loopback");
app.use(express.json({ limit: "10kb" }));
app.use(attachUser);
app.use((_req, res, next) => {
  res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY" });
  next();
});

// ---------- Rate limit for sign-in and sign-up (per IP, in memory) ----------
const attempts = new Map();
const AUTH_WINDOW_MS = 15 * 60_000;
const AUTH_MAX = 20;
const rateLimit = (req, res, next) => {
  const now = Date.now();
  const entry = attempts.get(req.ip);
  if (!entry || entry.reset < now) attempts.set(req.ip, { count: 1, reset: now + AUTH_WINDOW_MS });
  else if (++entry.count > AUTH_MAX) {
    return res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
  }
  next();
};

const startSession = (res, user) => {
  const { token, expires } = createSession(user.id);
  const cookie = sessionCookie(token, expires);
  res.cookie(cookie.name, cookie.value, cookie.options);
  res.json({ user });
};

// ---------- Auth ----------
app.post("/api/auth/register", rateLimit, async (req, res) => {
  const result = await registerUser(req.body ?? {});
  if (!result.ok) return res.status(400).json({ error: result.error });
  startSession(res, result.user);
});

app.post("/api/auth/login", rateLimit, async (req, res) => {
  const result = await checkLogin(req.body ?? {});
  if (!result.ok) return res.status(401).json({ error: result.error });
  startSession(res, result.user);
});

app.post("/api/auth/logout", (req, res) => {
  if (req.sessionToken) deleteSession(req.sessionToken);
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => res.json({ user: req.user }));

app.delete("/api/auth/account", requireUser, (req, res) => {
  stream.disconnect(req.user.id);
  deleteUser(req.user.id);
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
});

// ---------- Market ----------
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/market", (_req, res) => res.json(market.snapshot()));
app.get("/api/stream", requireUser, (req, res) => stream.connect(req, res));

// ---------- Account ----------
app.get("/api/account", requireUser, (req, res) => res.json({ account: loadAccount(req.user.id) }));

const ACTION_OPTIONS = { resetAccount: { resetHistory: true } };

app.post("/api/account/:action", requireUser, (req, res) => {
  const action = Object.hasOwn(actions, req.params.action) ? actions[req.params.action] : null;
  if (!action) return res.status(404).json({ error: "Unknown action." });

  const result = updateAccount(req.user.id, (acc) => action(acc, req.body ?? {}), ACTION_OPTIONS[req.params.action]);
  if (!result.ok) return res.status(400).json({ error: result.error });

  const { ok: _ok, acc, ...extra } = result;
  stream.account(req.user.id, acc); // keep the user's other tabs in step
  res.json({ ...extra, account: acc });
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));

// Read-only database viewer at /dev (development only, this computer only).
mountDevtools(app);

// ---------- Built web app (npm run build), for running without Vite ----------
if (existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: "1h" }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(DIST, "index.html")));
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: error.expose ? error.message : "Something went wrong on the server." });
});

market.start();
engine.start();
purgeExpiredSessions();
setInterval(purgeExpiredSessions, 6 * 60 * 60_000).unref();

const server = app.listen(PORT, () => console.log(`Nivesh API listening on http://localhost:${PORT}`));

const shutdown = () => {
  engine.stop();
  market.stop(); // saves the latest prices
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
