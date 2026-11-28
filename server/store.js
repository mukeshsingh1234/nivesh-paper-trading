import { db, transaction } from "./db.js";

// Reads and writes a user's paper account. In memory an account has the same
// shape the browser app uses (cash, holdings, funds, pending, sips, alerts,
// orders, watchlist), so the pure rules in src/lib work unchanged on the server.

const HISTORY_LIMIT = 1000;

const q = {
  user: db.prepare("SELECT cash FROM users WHERE id = ?"),
  holdings: db.prepare("SELECT symbol, qty, avg_price FROM holdings WHERE user_id = ?"),
  funds: db.prepare("SELECT fund_id, units, avg_nav FROM fund_holdings WHERE user_id = ?"),
  pending: db.prepare("SELECT * FROM pending_orders WHERE user_id = ? ORDER BY created_at DESC"),
  sips: db.prepare("SELECT * FROM sips WHERE user_id = ? ORDER BY created_at DESC"),
  alerts: db.prepare("SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC"),
  orders: db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?"),
  watchlist: db.prepare("SELECT symbol FROM watchlist WHERE user_id = ? ORDER BY position"),

  setCash: db.prepare("UPDATE users SET cash = ? WHERE id = ?"),
  clear: Object.fromEntries(
    ["holdings", "fund_holdings", "pending_orders", "sips", "alerts", "watchlist"].map((t) => [
      t,
      db.prepare(`DELETE FROM ${t} WHERE user_id = ?`),
    ]),
  ),
  clearOrders: db.prepare("DELETE FROM orders WHERE user_id = ?"),
  addHolding: db.prepare("INSERT INTO holdings (user_id, symbol, qty, avg_price) VALUES (?, ?, ?, ?)"),
  addFund: db.prepare("INSERT INTO fund_holdings (user_id, fund_id, units, avg_nav) VALUES (?, ?, ?, ?)"),
  addPending: db.prepare("INSERT INTO pending_orders (id, user_id, side, symbol, qty, limit_price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"),
  addSip: db.prepare(`INSERT INTO sips (id, user_id, fund_id, amount, day, status, next_date, paid, skipped, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  addAlert: db.prepare(`INSERT INTO alerts (id, user_id, symbol, direction, price, created_at, triggered_at, triggered_price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
  addOrder: db.prepare(`INSERT INTO orders (id, user_id, side, kind, symbol, qty, price, total, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  addWatch: db.prepare("INSERT INTO watchlist (user_id, symbol, position) VALUES (?, ?, ?)"),
};

const toOrder = (r) => ({ id: r.id, time: r.created_at, side: r.side, kind: r.kind, symbol: r.symbol, qty: r.qty, price: r.price, total: r.total });

/**
 * Loads a user's account. `withHistory: false` leaves `orders` empty; that is
 * how mutations work, so every order in the result afterwards is a new one to insert.
 */
export const loadAccount = (userId, { withHistory = true } = {}) => {
  const user = q.user.get(userId);
  if (!user) return null;
  return {
    cash: user.cash,
    holdings: Object.fromEntries(q.holdings.all(userId).map((r) => [r.symbol, { qty: r.qty, avgPrice: r.avg_price }])),
    funds: Object.fromEntries(q.funds.all(userId).map((r) => [r.fund_id, { units: r.units, avgNav: r.avg_nav }])),
    pending: q.pending.all(userId).map((r) => ({ id: r.id, time: r.created_at, side: r.side, symbol: r.symbol, qty: r.qty, limit: r.limit_price })),
    sips: q.sips.all(userId).map((r) => ({
      id: r.id, fundId: r.fund_id, amount: r.amount, day: r.day, status: r.status,
      created: r.created_at, nextDate: r.next_date, paid: r.paid, skipped: r.skipped,
    })),
    alerts: q.alerts.all(userId).map((r) => ({
      id: r.id, symbol: r.symbol, direction: r.direction, price: r.price, created: r.created_at,
      ...(r.triggered_at && { triggeredAt: r.triggered_at, triggeredPrice: r.triggered_price }),
    })),
    orders: withHistory ? q.orders.all(userId, HISTORY_LIMIT).map(toOrder) : [],
    watchlist: q.watchlist.all(userId).map((r) => r.symbol),
  };
};

/** Writes `acc` back. Small tables are rewritten whole; orders in `acc.orders` are inserted as new. */
const saveAccount = (userId, acc, { resetHistory = false } = {}) => {
  q.setCash.run(acc.cash, userId);
  for (const stmt of Object.values(q.clear)) stmt.run(userId);
  if (resetHistory) q.clearOrders.run(userId);

  for (const [symbol, h] of Object.entries(acc.holdings)) q.addHolding.run(userId, symbol, h.qty, h.avgPrice);
  for (const [fundId, f] of Object.entries(acc.funds)) q.addFund.run(userId, fundId, f.units, f.avgNav);
  for (const p of acc.pending) q.addPending.run(p.id, userId, p.side, p.symbol, p.qty, p.limit, p.time);
  for (const s of acc.sips) q.addSip.run(s.id, userId, s.fundId, s.amount, s.day, s.status, s.nextDate, s.paid, s.skipped, s.created);
  for (const a of acc.alerts) {
    q.addAlert.run(a.id, userId, a.symbol, a.direction, a.price, a.created, a.triggeredAt ?? null, a.triggeredPrice ?? null);
  }
  acc.watchlist.forEach((symbol, i) => q.addWatch.run(userId, symbol, i));
  // Oldest first, so created_at ties keep the right order by rowid.
  for (const o of [...acc.orders].reverse()) q.addOrder.run(o.id, userId, o.side, o.kind, o.symbol, o.qty, o.price, o.total, o.time);
};

/**
 * Loads the account, runs `fn(acc)` and, if it returns `{ ok: true, acc }`, saves the
 * result, all in one transaction. Returns what `fn` returned, plus the saved account.
 */
export const updateAccount = (userId, fn, options) =>
  transaction(() => {
    const acc = loadAccount(userId, { withHistory: false });
    if (!acc) return { ok: false, error: "Account not found." };
    const result = fn(acc);
    if (!result.ok) return result;
    saveAccount(userId, result.acc, options);
    return { ...result, acc: loadAccount(userId) };
  });

/** Users who have something the engine must check on each tick. */
export const usersWithOpenItems = () =>
  db.prepare(`
    SELECT user_id FROM pending_orders
    UNION SELECT user_id FROM alerts WHERE triggered_at IS NULL
  `).all().map((r) => r.user_id);

export const usersWithDueSips = (todayKey) =>
  db.prepare("SELECT DISTINCT user_id FROM sips WHERE status = 'ACTIVE' AND next_date <= ?").all(todayKey).map((r) => r.user_id);
