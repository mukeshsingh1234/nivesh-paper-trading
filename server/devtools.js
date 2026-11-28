import { db } from "./db.js";

// Read-only database viewer for development, at http://localhost:4000/dev.
// Disabled when NODE_ENV=production, answers only requests from this computer,
// and masks password and session hashes. It never writes to the database.

const MASKED = {
  users: { password_hash: () => "•••• hidden (scrypt hash)" },
  sessions: { token_hash: (v) => `${String(v).slice(0, 8)}… (hidden)` },
};

const ROW_LIMIT = 200;

const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/** Direct requests from this computer only. Anything relayed by a tunnel or proxy carries forwarding headers. */
const isLocal = (req) =>
  LOOPBACK.includes(req.socket.remoteAddress) &&
  !req.headers["x-forwarded-for"] && !req.headers["cf-connecting-ip"] && !req.headers.forwarded;

const tableNames = () =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);

/** Newest rows first where the table has a time column. */
const ORDER = {
  users: "created_at DESC",
  sessions: "created_at DESC",
  orders: "created_at DESC, rowid DESC",
  pending_orders: "created_at DESC",
  sips: "created_at DESC",
  alerts: "created_at DESC",
  quotes: "symbol",
  holdings: "user_id, symbol",
  fund_holdings: "user_id, fund_id",
  watchlist: "user_id, position",
};

const describeTable = (name) => {
  const columns = db.prepare(`PRAGMA table_info(${JSON.stringify(name)})`).all().map((c) => ({
    name: c.name,
    type: c.type,
    primaryKey: c.pk > 0,
    notNull: Boolean(c.notnull),
  }));
  const foreignKeys = db.prepare(`PRAGMA foreign_key_list(${JSON.stringify(name)})`).all()
    .map((f) => ({ column: f.from, references: `${f.table}.${f.to}` }));
  const count = db.prepare(`SELECT COUNT(*) AS n FROM ${JSON.stringify(name)}`).get().n;
  const order = ORDER[name] ? ` ORDER BY ${ORDER[name]}` : "";
  const masks = MASKED[name] ?? {};
  const rows = db.prepare(`SELECT * FROM ${JSON.stringify(name)}${order} LIMIT ${ROW_LIMIT}`).all().map((row) => {
    const out = { ...row };
    for (const [col, mask] of Object.entries(masks)) if (col in out) out[col] = mask(out[col]);
    if (name === "quotes" && typeof out.day === "string") out.day = `${JSON.parse(out.day).length} prices today`;
    return out;
  });
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)?.sql;
  return { name, count, columns, foreignKeys, rows, sql, limited: count > ROW_LIMIT };
};

export const mountDevtools = (app) => {
  if (process.env.NODE_ENV === "production") return;

  const guard = (req, res, next) => (isLocal(req) ? next() : res.status(403).send("The database viewer only works on this computer."));

  app.get("/dev/api/tables", guard, (_req, res) => {
    res.json(tableNames().map((name) => ({ name, count: db.prepare(`SELECT COUNT(*) AS n FROM ${JSON.stringify(name)}`).get().n })));
  });

  app.get("/dev/api/tables/:name", guard, (req, res) => {
    if (!tableNames().includes(req.params.name)) return res.status(404).json({ error: "No such table." });
    res.json(describeTable(req.params.name));
  });

  app.get("/dev", guard, (_req, res) => res.type("html").send(PAGE));
};

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nivesh · Backend & database</title>
<style>
  :root { color-scheme: light dark; --bg:#f5f3ee; --surface:#fff; --surface-2:#efede6; --border:#e4e0d6; --text:#102221; --text-2:#475957; --text-3:#5d6a66; --accent:#0f766e; --accent-soft:#e0f1ee; --warn:#955800; }
  @media (prefers-color-scheme: dark) { :root { --bg:#09141a; --surface:#0f1d24; --surface-2:#15262e; --border:#1d313a; --text:#e4eeed; --text-2:#a0b3b1; --text-3:#7f9694; --accent:#2dd4bf; --accent-soft:#0f3330; --warn:#fbbf24; } }
  * { box-sizing: border-box; margin: 0; }
  body { font: 14px/1.5 "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif; background: var(--bg); color: var(--text); }
  header { display:flex; align-items:center; gap:16px; padding:14px 24px; background:var(--surface); border-bottom:1px solid var(--border); position:sticky; top:0; z-index:2; }
  header h1 { font-size:17px; }
  header .tag { padding:3px 10px; border-radius:999px; background:var(--accent-soft); color:var(--accent); font-size:12px; font-weight:700; }
  header .right { margin-left:auto; display:flex; align-items:center; gap:14px; color:var(--text-2); font-size:13px; }
  .tabs { display:flex; gap:4px; }
  .tab { padding:7px 14px; border-radius:10px; border:0; background:none; color:var(--text-2); font:inherit; font-weight:600; cursor:pointer; }
  .tab.active { background:var(--accent-soft); color:var(--accent); }
  .layout { display:grid; grid-template-columns:240px minmax(0,1fr); min-height:calc(100vh - 61px); }
  nav { padding:16px 12px; border-right:1px solid var(--border); background:var(--surface); }
  nav h2 { font-size:12px; text-transform:uppercase; letter-spacing:.05em; color:var(--text-3); margin:0 8px 8px; }
  nav button { width:100%; display:flex; justify-content:space-between; padding:8px 10px; border:0; border-radius:10px; background:none; color:var(--text); font:inherit; cursor:pointer; text-align:left; }
  nav button:hover { background:var(--surface-2); }
  nav button.active { background:var(--accent-soft); color:var(--accent); font-weight:700; }
  nav .n { color:var(--text-3); font-variant-numeric:tabular-nums; }
  main { padding:24px; min-width:0; }
  .card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:18px; margin-bottom:18px; }
  .card h3 { font-size:15px; margin-bottom:10px; }
  .meta { color:var(--text-2); margin-bottom:14px; }
  .cols { display:flex; flex-wrap:wrap; gap:8px; }
  .col { padding:4px 10px; border-radius:8px; background:var(--surface-2); font-size:13px; }
  .col b { font-weight:700; } .col small { color:var(--text-3); margin-left:4px; }
  .col.pk { background:var(--accent-soft); color:var(--accent); }
  .table-wrap { overflow:auto; max-height:62vh; border:1px solid var(--border); border-radius:12px; }
  table { border-collapse:collapse; width:100%; font-size:13px; }
  th { position:sticky; top:0; background:var(--surface-2); text-align:left; padding:8px 12px; white-space:nowrap; font-size:12px; color:var(--text-2); }
  td { padding:7px 12px; border-top:1px solid var(--border); white-space:nowrap; font-variant-numeric:tabular-nums; max-width:360px; overflow:hidden; text-overflow:ellipsis; }
  td.null { color:var(--text-3); font-style:italic; }
  tr.changed td { animation: flash 1.2s ease-out; }
  @keyframes flash { from { background:var(--accent-soft); } }
  pre { white-space:pre-wrap; font:12px/1.55 ui-monospace, Consolas, monospace; color:var(--text-2); background:var(--surface-2); padding:12px; border-radius:10px; }
  .empty { color:var(--text-3); padding:24px; text-align:center; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:14px; }
  .box { border:1px solid var(--border); border-radius:12px; padding:14px; background:var(--surface-2); }
  .box b { display:block; margin-bottom:4px; } .box code { font-size:12px; color:var(--accent); }
  .flow { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:6px 0 4px; }
  .flow span { padding:8px 12px; border-radius:10px; background:var(--accent-soft); color:var(--accent); font-weight:700; }
  .flow i { color:var(--text-3); font-style:normal; }
  .routes td:first-child { font-weight:700; color:var(--accent); }
  .note { color:var(--warn); font-size:13px; }
  label { display:flex; align-items:center; gap:6px; cursor:pointer; }
</style>
</head>
<body>
<header>
  <h1>Nivesh backend</h1><span class="tag">Read-only · dev only</span>
  <div class="tabs"><button class="tab active" data-view="db">Database</button><button class="tab" data-view="arch">How it works</button></div>
  <div class="right"><label><input type="checkbox" id="live" checked /> Live refresh (2s)</label><span id="stamp"></span></div>
</header>

<div class="layout" id="db-view">
  <nav><h2>Tables</h2><div id="tables"></div></nav>
  <main id="detail"><p class="empty">Pick a table.</p></main>
</div>

<main id="arch-view" hidden>
  <div class="card">
    <h3>Request flow</h3>
    <div class="flow"><span>Browser (React)</span><i>→ /api via Vite proxy →</i><span>Express API :4000</span><i>→</i><span>SQLite file</span></div>
    <div class="flow"><span>Price simulator</span><i>→ every 2s →</i><span>Engine: limit fills, alerts</span><i>→ server-sent events →</i><span>Every open tab</span></div>
    <p class="meta">Database file: <code>server/data/nivesh.db</code>. Every account change runs in one transaction.</p>
  </div>
  <div class="card">
    <h3>Server files</h3>
    <div class="grid">
      <div class="box"><b>index.js</b>Express app, routes, live stream, serves the built site. <code>server/index.js</code></div>
      <div class="box"><b>db.js</b>Opens SQLite and creates the tables below. <code>server/db.js</code></div>
      <div class="box"><b>auth.js</b>scrypt password hashes, session cookies, sign-in checks. <code>server/auth.js</code></div>
      <div class="box"><b>actions.js</b>Buy, sell, limit orders, funds, SIPs, alerts, with validation. <code>server/actions.js</code></div>
      <div class="box"><b>store.js</b>Loads an account from the tables and saves it back. <code>server/store.js</code></div>
      <div class="box"><b>market.js</b>Simulated prices; saves them to the quotes table. <code>server/market.js</code></div>
      <div class="box"><b>engine.js</b>Fills limit orders, fires alerts, pays SIPs on their dates. <code>server/engine.js</code></div>
      <div class="box"><b>stream.js</b>Server-sent events: prices, account updates, notices. <code>server/stream.js</code></div>
    </div>
  </div>
  <div class="card">
    <h3>API routes</h3>
    <div class="table-wrap"><table class="routes"><thead><tr><th>Method</th><th>Path</th><th>What it does</th></tr></thead><tbody>
      <tr><td>POST</td><td>/api/auth/register</td><td>Create an account and sign in</td></tr>
      <tr><td>POST</td><td>/api/auth/login</td><td>Sign in (rate-limited)</td></tr>
      <tr><td>POST</td><td>/api/auth/logout</td><td>End this session</td></tr>
      <tr><td>GET</td><td>/api/auth/me</td><td>Who is signed in</td></tr>
      <tr><td>DELETE</td><td>/api/auth/account</td><td>Delete the account and all its rows</td></tr>
      <tr><td>GET</td><td>/api/market</td><td>All quotes with today's prices</td></tr>
      <tr><td>GET</td><td>/api/stream</td><td>Live events: prices, account, notice</td></tr>
      <tr><td>GET</td><td>/api/account</td><td>The signed-in user's paper account</td></tr>
      <tr><td>POST</td><td>/api/account/:action</td><td>buy, sell, placeLimit, cancelPending, investFund, redeemFund, startSip, pauseSip, resumeSip, cancelSip, addAlert, removeAlert, clearTriggeredAlerts, toggleWatch, addFunds, resetAccount</td></tr>
    </tbody></table></div>
  </div>
</main>

<script>
  const $ = (s) => document.querySelector(s);
  let current = null, lastRows = new Map();

  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const cell = (v) => v === null ? '<td class="null">null</td>' : '<td title="' + esc(v) + '">' + esc(typeof v === "number" && !Number.isInteger(v) ? v.toFixed(4) : v) + "</td>";

  async function loadTables() {
    const tables = await (await fetch("/dev/api/tables")).json();
    if (!current) current = tables.find((t) => t.name === "users")?.name ?? tables[0]?.name;
    $("#tables").innerHTML = tables.map((t) =>
      '<button data-t="' + t.name + '" class="' + (t.name === current ? "active" : "") + '"><span>' + t.name + '</span><span class="n">' + t.count + "</span></button>").join("");
  }

  async function loadTable() {
    if (!current) return;
    const t = await (await fetch("/dev/api/tables/" + current)).json();
    const keyOf = (r) => JSON.stringify(r);
    const before = lastRows.get(current);
    const seen = new Set(before ?? []);
    lastRows.set(current, t.rows.map(keyOf));
    const head = t.columns.map((c) => "<th>" + esc(c.name) + "</th>").join("");
    const body = t.rows.map((r) => '<tr class="' + (before && !seen.has(keyOf(r)) ? "changed" : "") + '">' + t.columns.map((c) => cell(r[c.name])).join("") + "</tr>").join("");
    $("#detail").innerHTML =
      '<div class="card"><h3>' + esc(t.name) + '</h3><p class="meta">' + t.count + " rows" + (t.limited ? " · showing the first 200" : "") +
      (t.foreignKeys.length ? " · links to " + t.foreignKeys.map((f) => esc(f.column) + " → " + esc(f.references)).join(", ") : "") + "</p>" +
      '<div class="cols">' + t.columns.map((c) => '<span class="col' + (c.primaryKey ? " pk" : "") + '"><b>' + esc(c.name) + "</b><small>" + esc(c.type || "any") + (c.primaryKey ? " · key" : "") + "</small></span>").join("") + "</div></div>" +
      '<div class="card">' + (t.rows.length ? '<div class="table-wrap"><table><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>" : '<p class="empty">No rows yet. Use the app and they will appear here.</p>') + "</div>" +
      '<div class="card"><h3>SQL definition</h3><pre>' + esc(t.sql ?? "") + "</pre></div>";
    $("#stamp").textContent = "Updated " + new Date().toLocaleTimeString();
  }

  async function refresh() {
    try { await loadTables(); await loadTable(); }
    catch { $("#stamp").textContent = "Server not reachable"; }
  }

  $("#tables").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-t]");
    if (!b) return;
    current = b.dataset.t;
    refresh();
  });

  document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
    $("#db-view").hidden = tab.dataset.view !== "db";
    $("#arch-view").hidden = tab.dataset.view !== "arch";
  }));

  setInterval(() => { if ($("#live").checked && !$("#db-view").hidden) refresh(); }, 2000);
  refresh();
</script>
</body>
</html>`;
