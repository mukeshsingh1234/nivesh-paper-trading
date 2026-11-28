import { createContext, useContext, useEffect, useRef, useState } from "react";
import { STARTING_CASH } from "../config";
import { FUNDS } from "../data/stocks";
import { useMarket } from "./MarketContext";
import { useToast } from "./ToastContext";
import { formatINR } from "../lib/format";
import { addFundUnits, addMonth, nextOnOrAfter, processDueSips, todayKey } from "../lib/sip";

// Paper-trading account: virtual cash, stock and fund holdings, pending limit
// orders, monthly SIPs, price alerts, order history and watchlist, saved in this
// browser's localStorage. No real money is involved.
//
// Limit orders reserve what they need when placed: a buy limit sets aside
// qty × limit price from cash, a sell limit holds back its shares. They fill on
// the first price tick that reaches the limit, at that tick's price.
//
// SIPs follow the real calendar. Instalments that fell due while the app was
// closed are paid when it next opens; one is skipped if the balance is short.

const SIP_CHECK_MS = 30_000;

const freshAccount = () => ({
  cash: STARTING_CASH,
  holdings: {}, // symbol -> { qty, avgPrice }
  funds: {}, // fund id -> { units, avgNav }
  pending: [], // { id, time, side, symbol, qty, limit }
  sips: [], // { id, fundId, amount, day, status, created, nextDate, paid, skipped }
  alerts: [], // { id, symbol, direction, price, created, triggeredAt?, triggeredPrice? }
  orders: [], // newest first
  watchlist: ["RELIANCE", "TCS", "HDFCBANK", "INFY"],
});

const loadAccount = (storageKey) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved ? { ...freshAccount(), ...saved } : freshAccount();
  } catch {
    return freshAccount();
  }
};

const newOrder = (side, kind, symbol, qty, price) => ({
  id: crypto.randomUUID(),
  time: new Date().toISOString(),
  side,
  kind, // MARKET | LIMIT | FUND | SIP
  symbol,
  qty,
  price,
  total: qty * price,
});

// Pure helpers: each takes an account and returns part of the next one.
const addShares = (acc, symbol, qty, price) => {
  const held = acc.holdings[symbol] ?? { qty: 0, avgPrice: 0 };
  const totalQty = held.qty + qty;
  return {
    ...acc.holdings,
    [symbol]: { qty: totalQty, avgPrice: (held.qty * held.avgPrice + qty * price) / totalQty },
  };
};

const removeShares = (acc, symbol, qty) => {
  const holdings = { ...acc.holdings };
  const remaining = holdings[symbol].qty - qty;
  if (remaining === 0) delete holdings[symbol];
  else holdings[symbol] = { ...holdings[symbol], qty: remaining };
  return holdings;
};

/** Shares of `symbol` held back by pending sell limits. */
const reservedShares = (pending, symbol) =>
  pending.filter((p) => p.side === "SELL" && p.symbol === symbol).reduce((sum, p) => sum + p.qty, 0);

const isWholeQty = (qty) => Number.isInteger(qty) && qty >= 1;

const fundName = (id) => FUNDS.find((f) => f.id === id)?.name ?? id;

/** Limit orders whose price has been reached in `quotes`. */
const findFills = (pending, quotes) =>
  pending
    .map((order) => ({ order, price: quotes[order.symbol]?.price }))
    .filter(({ order, price }) =>
      price !== undefined && (order.side === "BUY" ? price <= order.limit : price >= order.limit));

/** Untriggered alerts whose price has been crossed in `quotes`. */
const findAlertHits = (alerts, quotes) =>
  alerts
    .filter((a) => !a.triggeredAt)
    .map((alert) => ({ alert, price: quotes[alert.symbol]?.price }))
    .filter(({ alert, price }) =>
      price !== undefined && (alert.direction === "ABOVE" ? price >= alert.price : price <= alert.price));

const applyFills = (acc, fills) => {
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

const applyAlertHits = (acc, hits) => {
  const byId = new Map(hits.map((h) => [h.alert.id, h.price]));
  const time = new Date().toISOString();
  return {
    ...acc,
    alerts: acc.alerts.map((a) =>
      byId.has(a.id) && !a.triggeredAt ? { ...a, triggeredAt: time, triggeredPrice: byId.get(a.id) } : a),
  };
};

const sipToast = (event) =>
  event.type === "paid"
    ? `SIP paid: ${formatINR(event.sip.amount)} into ${fundName(event.sip.fundId)}`
    : `SIP skipped: not enough balance for ${formatINR(event.sip.amount)} into ${fundName(event.sip.fundId)}`;

const PortfolioContext = createContext(null);

/** `storageKey` is where this account is saved; remount (change `key`) to switch accounts. */
export function PortfolioProvider({ storageKey, children }) {
  const { onTick, latestNav } = useMarket();
  const showToast = useToast();

  // Pay any SIP instalments that fell due while the app was closed.
  const [boot] = useState(() => processDueSips(loadAccount(storageKey), todayKey(), latestNav, newOrder));
  const [account, setAccount] = useState(boot.acc);
  const accountRef = useRef(account);
  const bootEvents = useRef(boot.events);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(account));
    accountRef.current = account;
  }, [account, storageKey]);

  // Tell the user about catch-up SIP instalments once, after the first render.
  useEffect(() => {
    const events = bootEvents.current;
    bootEvents.current = [];
    events.forEach((e) => showToast(sipToast(e), e.type === "paid" ? "success" : "warning"));
  }, [showToast]);

  // Every price tick: fill limit orders and fire price alerts.
  useEffect(() => onTick((quotes) => {
    const fills = findFills(accountRef.current.pending, quotes);
    const hits = findAlertHits(accountRef.current.alerts, quotes);
    if (fills.length === 0 && hits.length === 0) return;

    setAccount((acc) => applyAlertHits(applyFills(acc, fills), hits));

    for (const { order, price } of fills) {
      showToast(`Limit ${order.side === "BUY" ? "buy" : "sell"} filled: ${order.qty} ${order.symbol} at ${formatINR(price)}`);
    }
    for (const { alert, price } of hits) {
      showToast(`${alert.symbol} is ${alert.direction === "ABOVE" ? "above" : "below"} ${formatINR(alert.price)}, now ${formatINR(price)}`, "info");
    }
  }), [onTick, showToast]);

  // While the app is open, pay SIP instalments as their dates arrive.
  useEffect(() => {
    const timer = setInterval(() => {
      const { events } = processDueSips(accountRef.current, todayKey(), latestNav, newOrder);
      if (events.length === 0) return;
      setAccount((acc) => processDueSips(acc, todayKey(), latestNav, newOrder).acc);
      events.forEach((e) => showToast(sipToast(e), e.type === "paid" ? "success" : "warning"));
    }, SIP_CHECK_MS);
    return () => clearInterval(timer);
  }, [latestNav, showToast]);

  /** Shares of `symbol` that can be sold now (held minus those in pending sells). */
  const sellableQty = (symbol) =>
    (account.holdings[symbol]?.qty ?? 0) - reservedShares(account.pending, symbol);

  /** Market buy at `price`. Returns { ok, error }. */
  const buy = (symbol, qty, price) => {
    if (!isWholeQty(qty)) return { ok: false, error: "Enter a whole number of shares." };
    if (qty * price > account.cash) return { ok: false, error: "Not enough virtual balance for this order." };

    setAccount((acc) => ({
      ...acc,
      cash: acc.cash - qty * price,
      holdings: addShares(acc, symbol, qty, price),
      orders: [newOrder("BUY", "MARKET", symbol, qty, price), ...acc.orders],
    }));
    return { ok: true };
  };

  /** Market sell at `price`. Returns { ok, error }. */
  const sell = (symbol, qty, price) => {
    if (!isWholeQty(qty)) return { ok: false, error: "Enter a whole number of shares." };
    const available = sellableQty(symbol);
    if (qty > available) {
      return { ok: false, error: `You can sell up to ${available} shares${reservedShares(account.pending, symbol) ? " (the rest are in pending sell orders)" : ""}.` };
    }

    setAccount((acc) => ({
      ...acc,
      cash: acc.cash + qty * price,
      holdings: removeShares(acc, symbol, qty),
      orders: [newOrder("SELL", "MARKET", symbol, qty, price), ...acc.orders],
    }));
    return { ok: true };
  };

  /** Place a limit order. Returns { ok, error }. */
  const placeLimit = (side, symbol, qty, limit) => {
    if (!isWholeQty(qty)) return { ok: false, error: "Enter a whole number of shares." };
    if (!(limit > 0)) return { ok: false, error: "Enter a limit price above zero." };
    if (side === "BUY" && qty * limit > account.cash) {
      return { ok: false, error: "Not enough virtual balance to reserve for this order." };
    }
    if (side === "SELL" && qty > sellableQty(symbol)) {
      return { ok: false, error: `You can sell up to ${sellableQty(symbol)} shares.` };
    }

    const order = { id: crypto.randomUUID(), time: new Date().toISOString(), side, symbol, qty, limit };
    setAccount((acc) => ({
      ...acc,
      cash: side === "BUY" ? acc.cash - qty * limit : acc.cash,
      pending: [order, ...acc.pending],
    }));
    return { ok: true };
  };

  const cancelPending = (id) =>
    setAccount((acc) => {
      const order = acc.pending.find((p) => p.id === id);
      if (!order) return acc;
      return {
        ...acc,
        cash: order.side === "BUY" ? acc.cash + order.qty * order.limit : acc.cash,
        pending: acc.pending.filter((p) => p.id !== id),
      };
    });

  /** Invest a rupee amount in a fund at `nav`. Returns { ok, error }. */
  const investFund = (fund, amount, nav) => {
    if (!(amount >= fund.minSip)) return { ok: false, error: `The minimum investment is ${formatINR(fund.minSip)}.` };
    if (amount > account.cash) return { ok: false, error: "Not enough virtual balance." };

    setAccount((acc) => ({
      ...acc,
      cash: acc.cash - amount,
      funds: addFundUnits(acc.funds, fund.id, amount, nav),
      orders: [newOrder("BUY", "FUND", fund.id, amount / nav, nav), ...acc.orders],
    }));
    return { ok: true, units: amount / nav };
  };

  /** Redeem a rupee amount (or everything, when `all`) from a fund at `nav`. */
  const redeemFund = (fund, amount, nav, all = false) => {
    const held = account.funds[fund.id];
    if (!held) return { ok: false, error: "You don't hold this fund." };
    const value = held.units * nav;
    if (!all && !(amount > 0)) return { ok: false, error: "Enter an amount to redeem." };
    if (!all && amount > value + 0.005) return { ok: false, error: `You can redeem up to ${formatINR(value)}.` };

    const units = all ? held.units : Math.min(held.units, amount / nav);
    setAccount((acc) => {
      const funds = { ...acc.funds };
      const remaining = funds[fund.id].units - units;
      if (remaining < 1e-6) delete funds[fund.id];
      else funds[fund.id] = { ...funds[fund.id], units: remaining };
      return {
        ...acc,
        cash: acc.cash + units * nav,
        funds,
        orders: [newOrder("SELL", "FUND", fund.id, units, nav), ...acc.orders],
      };
    });
    return { ok: true, amount: units * nav };
  };

  /**
   * Start a monthly SIP on `day` (1–28). When `payNow`, or when today is the SIP
   * day, the first instalment is paid at once. Returns { ok, error, paidNow, nextDate }.
   */
  const startSip = (fund, amount, day, payNow) => {
    if (!(amount >= fund.minSip)) return { ok: false, error: `The minimum SIP is ${formatINR(fund.minSip)} a month.` };
    if (!(day >= 1 && day <= 28)) return { ok: false, error: "Pick a SIP date between the 1st and the 28th." };

    const today = todayKey();
    const upcoming = nextOnOrAfter(today, day);
    const paidNow = payNow || upcoming === today;
    if (paidNow && amount > account.cash) return { ok: false, error: "Not enough virtual balance for the first instalment." };

    const nav = latestNav(fund.id);
    const nextDate = upcoming === today ? addMonth(upcoming, day) : upcoming;
    const sip = {
      id: crypto.randomUUID(),
      fundId: fund.id,
      amount,
      day,
      status: "ACTIVE",
      created: new Date().toISOString(),
      nextDate,
      paid: paidNow ? 1 : 0,
      skipped: 0,
    };

    setAccount((acc) => ({
      ...acc,
      sips: [sip, ...acc.sips],
      ...(paidNow && {
        cash: acc.cash - amount,
        funds: addFundUnits(acc.funds, fund.id, amount, nav),
        orders: [newOrder("BUY", "SIP", fund.id, amount / nav, nav), ...acc.orders],
      }),
    }));
    return { ok: true, paidNow, nextDate };
  };

  const updateSip = (id, change) =>
    setAccount((acc) => ({ ...acc, sips: acc.sips.map((s) => (s.id === id ? { ...s, ...change(s) } : s)) }));

  const pauseSip = (id) => updateSip(id, () => ({ status: "PAUSED" }));

  /** Resuming skips the dates missed while paused; the next instalment is the next SIP date after today. */
  const resumeSip = (id) =>
    updateSip(id, (s) => {
      const today = todayKey();
      const upcoming = nextOnOrAfter(today, s.day);
      return { status: "ACTIVE", nextDate: upcoming === today ? addMonth(upcoming, s.day) : upcoming };
    });

  const cancelSip = (id) => setAccount((acc) => ({ ...acc, sips: acc.sips.filter((s) => s.id !== id) }));

  /** Alert when `symbol` crosses `price`. Direction comes from where the price is now. */
  const addAlert = (symbol, price, currentPrice) => {
    if (!(price > 0)) return { ok: false, error: "Enter a price above zero." };
    if (Math.abs(price - currentPrice) < 0.01) return { ok: false, error: "Pick a price above or below the current price." };
    const alert = {
      id: crypto.randomUUID(),
      symbol,
      direction: price > currentPrice ? "ABOVE" : "BELOW",
      price,
      created: new Date().toISOString(),
    };
    setAccount((acc) => ({ ...acc, alerts: [alert, ...acc.alerts] }));
    return { ok: true, direction: alert.direction };
  };

  const removeAlert = (id) => setAccount((acc) => ({ ...acc, alerts: acc.alerts.filter((a) => a.id !== id) }));

  const clearTriggeredAlerts = () =>
    setAccount((acc) => ({ ...acc, alerts: acc.alerts.filter((a) => !a.triggeredAt) }));

  const addFunds = (amount) => setAccount((acc) => ({ ...acc, cash: acc.cash + amount }));

  const toggleWatch = (symbol) =>
    setAccount((acc) => ({
      ...acc,
      watchlist: acc.watchlist.includes(symbol)
        ? acc.watchlist.filter((s) => s !== symbol)
        : [...acc.watchlist, symbol],
    }));

  const resetAccount = () => setAccount(freshAccount());

  return (
    <PortfolioContext.Provider
      value={{
        ...account,
        sellableQty,
        buy,
        sell,
        placeLimit,
        cancelPending,
        investFund,
        redeemFund,
        startSip,
        pauseSip,
        resumeSip,
        cancelSip,
        addAlert,
        removeAlert,
        clearTriggeredAlerts,
        addFunds,
        toggleWatch,
        resetAccount,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePortfolio = () => useContext(PortfolioContext);
