import { STARTING_CASH } from "../config.js";

// Pure paper-account rules, kept free of React so they can be unit tested.
// Each function takes account data and returns new data; nothing is mutated.

export const freshAccount = () => ({
  cash: STARTING_CASH,
  holdings: {}, // symbol -> { qty, avgPrice }
  funds: {}, // fund id -> { units, avgNav }
  pending: [], // { id, time, side, symbol, qty, limit }
  sips: [], // { id, fundId, amount, day, status, created, nextDate, paid, skipped }
  alerts: [], // { id, symbol, direction, price, created, triggeredAt?, triggeredPrice? }
  orders: [], // newest first
  watchlist: ["RELIANCE", "TCS", "HDFCBANK", "INFY"],
});

export const newOrder = (side, kind, symbol, qty, price) => ({
  id: crypto.randomUUID(),
  time: new Date().toISOString(),
  side,
  kind, // MARKET | LIMIT | FUND | SIP
  symbol,
  qty,
  price,
  total: qty * price,
});

export const addShares = (acc, symbol, qty, price) => {
  const held = acc.holdings[symbol] ?? { qty: 0, avgPrice: 0 };
  const totalQty = held.qty + qty;
  return {
    ...acc.holdings,
    [symbol]: { qty: totalQty, avgPrice: (held.qty * held.avgPrice + qty * price) / totalQty },
  };
};

export const removeShares = (acc, symbol, qty) => {
  const holdings = { ...acc.holdings };
  const remaining = holdings[symbol].qty - qty;
  if (remaining === 0) delete holdings[symbol];
  else holdings[symbol] = { ...holdings[symbol], qty: remaining };
  return holdings;
};

/** Shares of `symbol` held back by pending sell limits. */
export const reservedShares = (pending, symbol) =>
  pending.filter((p) => p.side === "SELL" && p.symbol === symbol).reduce((sum, p) => sum + p.qty, 0);

export const isWholeQty = (qty) => Number.isInteger(qty) && qty >= 1;

/** Limit orders whose price has been reached in `quotes`. */
export const findFills = (pending, quotes) =>
  pending
    .map((order) => ({ order, price: quotes[order.symbol]?.price }))
    .filter(({ order, price }) =>
      price !== undefined && (order.side === "BUY" ? price <= order.limit : price >= order.limit));

/** Untriggered alerts whose price has been crossed in `quotes`. */
export const findAlertHits = (alerts, quotes) =>
  alerts
    .filter((a) => !a.triggeredAt)
    .map((alert) => ({ alert, price: quotes[alert.symbol]?.price }))
    .filter(({ alert, price }) =>
      price !== undefined && (alert.direction === "ABOVE" ? price >= alert.price : price <= alert.price));

export const applyFills = (acc, fills) => {
  let next = acc;
  for (const { order, price } of fills) {
    if (!next.pending.some((p) => p.id === order.id)) continue; // already handled
    const pending = next.pending.filter((p) => p.id !== order.id);
    const filled = newOrder(order.side, "LIMIT", order.symbol, order.qty, price);
    next = order.side === "BUY"
      ? {
          ...next,
          pending,
          // Cash was reserved at the limit price; return the difference.
          cash: next.cash + order.qty * (order.limit - price),
          holdings: addShares(next, order.symbol, order.qty, price),
          orders: [filled, ...next.orders],
        }
      : {
          ...next,
          pending,
          cash: next.cash + order.qty * price,
          holdings: removeShares(next, order.symbol, order.qty),
          orders: [filled, ...next.orders],
        };
  }
  return next;
};

export const applyAlertHits = (acc, hits) => {
  const byId = new Map(hits.map((h) => [h.alert.id, h.price]));
  const time = new Date().toISOString();
  return {
    ...acc,
    alerts: acc.alerts.map((a) =>
      byId.has(a.id) && !a.triggeredAt ? { ...a, triggeredAt: time, triggeredPrice: byId.get(a.id) } : a),
  };
};
