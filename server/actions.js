import { FUNDS, STOCKS } from "../src/data/stocks.js";
import { addShares, freshAccount, isWholeQty, newOrder, removeShares, reservedShares } from "../src/lib/account.js";
import { addFundUnits, addMonth, nextOnOrAfter, todayKey } from "../src/lib/sip.js";
import { market } from "./market.js";

// Account actions. Each takes the current account and the request body and returns
// { ok: true, acc } with the next account, or { ok: false, error } with a message
// for the user. Prices always come from the server's market, never from the client.

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const fail = (error) => ({ ok: false, error });

const MAX_TOP_UP = 1_000_000;

const findStock = (symbol) => STOCKS.find((s) => s.symbol === symbol);
const findFund = (id) => FUNDS.find((f) => f.id === id);

const sellable = (acc, symbol) => (acc.holdings[symbol]?.qty ?? 0) - reservedShares(acc.pending, symbol);

export const actions = {
  buy(acc, { symbol, qty }) {
    if (!findStock(symbol)) return fail("Unknown stock.");
    if (!isWholeQty(qty)) return fail("Enter a whole number of shares.");
    const price = market.stockPrice(symbol);
    if (qty * price > acc.cash) return fail("Not enough virtual balance for this order.");
    return {
      ok: true,
      price,
      acc: {
        ...acc,
        cash: acc.cash - qty * price,
        holdings: addShares(acc, symbol, qty, price),
        orders: [newOrder("BUY", "MARKET", symbol, qty, price)],
      },
    };
  },

  sell(acc, { symbol, qty }) {
    if (!findStock(symbol)) return fail("Unknown stock.");
    if (!isWholeQty(qty)) return fail("Enter a whole number of shares.");
    const available = sellable(acc, symbol);
    if (qty > available) {
      return fail(`You can sell up to ${available} shares${reservedShares(acc.pending, symbol) ? " (the rest are in pending sell orders)" : ""}.`);
    }
    const price = market.stockPrice(symbol);
    return {
      ok: true,
      price,
      acc: {
        ...acc,
        cash: acc.cash + qty * price,
        holdings: removeShares(acc, symbol, qty),
        orders: [newOrder("SELL", "MARKET", symbol, qty, price)],
      },
    };
  },

  placeLimit(acc, { side, symbol, qty, limit }) {
    if (!findStock(symbol)) return fail("Unknown stock.");
    if (side !== "BUY" && side !== "SELL") return fail("Choose buy or sell.");
    if (!isWholeQty(qty)) return fail("Enter a whole number of shares.");
    if (!(limit > 0)) return fail("Enter a limit price above zero.");
    if (side === "BUY" && qty * limit > acc.cash) return fail("Not enough virtual balance to reserve for this order.");
    if (side === "SELL" && qty > sellable(acc, symbol)) return fail(`You can sell up to ${sellable(acc, symbol)} shares.`);

    const order = { id: crypto.randomUUID(), time: new Date().toISOString(), side, symbol, qty, limit };
    return {
      ok: true,
      acc: { ...acc, cash: side === "BUY" ? acc.cash - qty * limit : acc.cash, pending: [order, ...acc.pending] },
    };
  },

  cancelPending(acc, { id }) {
    const order = acc.pending.find((p) => p.id === id);
    if (!order) return fail("That order is no longer open.");
    return {
      ok: true,
      acc: {
        ...acc,
        cash: order.side === "BUY" ? acc.cash + order.qty * order.limit : acc.cash,
        pending: acc.pending.filter((p) => p.id !== id),
      },
    };
  },

  investFund(acc, { fundId, amount }) {
    const fund = findFund(fundId);
    if (!fund) return fail("Unknown fund.");
    if (!(amount >= fund.minSip)) return fail(`The minimum investment is ${inr.format(fund.minSip)}.`);
    if (amount > acc.cash) return fail("Not enough virtual balance.");
    const nav = market.fundNav(fundId);
    return {
      ok: true,
      units: amount / nav,
      acc: {
        ...acc,
        cash: acc.cash - amount,
        funds: addFundUnits(acc.funds, fundId, amount, nav),
        orders: [newOrder("BUY", "FUND", fundId, amount / nav, nav)],
      },
    };
  },

  redeemFund(acc, { fundId, amount, all = false }) {
    const held = acc.funds[fundId];
    if (!held) return fail("You don't hold this fund.");
    const nav = market.fundNav(fundId);
    const value = held.units * nav;
    if (!all && !(amount > 0)) return fail("Enter an amount to redeem.");
    if (!all && amount > value + 0.005) return fail(`You can redeem up to ${inr.format(value)}.`);

    const units = all ? held.units : Math.min(held.units, amount / nav);
    const funds = { ...acc.funds };
    if (held.units - units < 1e-6) delete funds[fundId];
    else funds[fundId] = { ...held, units: held.units - units };
    return {
      ok: true,
      amount: units * nav,
      acc: { ...acc, cash: acc.cash + units * nav, funds, orders: [newOrder("SELL", "FUND", fundId, units, nav)] },
    };
  },

  startSip(acc, { fundId, amount, day, payNow }) {
    const fund = findFund(fundId);
    if (!fund) return fail("Unknown fund.");
    if (!(amount >= fund.minSip)) return fail(`The minimum SIP is ${inr.format(fund.minSip)} a month.`);
    if (!(Number.isInteger(day) && day >= 1 && day <= 28)) return fail("Pick a SIP date between the 1st and the 28th.");

    const today = todayKey();
    const upcoming = nextOnOrAfter(today, day);
    const paidNow = Boolean(payNow) || upcoming === today;
    if (paidNow && amount > acc.cash) return fail("Not enough virtual balance for the first instalment.");

    const nav = market.fundNav(fundId);
    const nextDate = upcoming === today ? addMonth(upcoming, day) : upcoming;
    const sip = {
      id: crypto.randomUUID(), fundId, amount, day, status: "ACTIVE",
      created: new Date().toISOString(), nextDate, paid: paidNow ? 1 : 0, skipped: 0,
    };
    return {
      ok: true,
      paidNow,
      nextDate,
      acc: {
        ...acc,
        sips: [sip, ...acc.sips],
        ...(paidNow && {
          cash: acc.cash - amount,
          funds: addFundUnits(acc.funds, fundId, amount, nav),
          orders: [newOrder("BUY", "SIP", fundId, amount / nav, nav)],
        }),
      },
    };
  },

  pauseSip(acc, { id }) {
    if (!acc.sips.some((s) => s.id === id)) return fail("SIP not found.");
    return { ok: true, acc: { ...acc, sips: acc.sips.map((s) => (s.id === id ? { ...s, status: "PAUSED" } : s)) } };
  },

  /** Resuming skips the dates missed while paused. */
  resumeSip(acc, { id }) {
    if (!acc.sips.some((s) => s.id === id)) return fail("SIP not found.");
    const today = todayKey();
    return {
      ok: true,
      acc: {
        ...acc,
        sips: acc.sips.map((s) => {
          if (s.id !== id) return s;
          const upcoming = nextOnOrAfter(today, s.day);
          return { ...s, status: "ACTIVE", nextDate: upcoming === today ? addMonth(upcoming, s.day) : upcoming };
        }),
      },
    };
  },

  cancelSip(acc, { id }) {
    if (!acc.sips.some((s) => s.id === id)) return fail("SIP not found.");
    return { ok: true, acc: { ...acc, sips: acc.sips.filter((s) => s.id !== id) } };
  },

  addAlert(acc, { symbol, price }) {
    if (!findStock(symbol)) return fail("Unknown stock.");
    if (!(price > 0)) return fail("Enter a price above zero.");
    const current = market.stockPrice(symbol);
    if (Math.abs(price - current) < 0.01) return fail("Pick a price above or below the current price.");
    const alert = {
      id: crypto.randomUUID(), symbol, price,
      direction: price > current ? "ABOVE" : "BELOW",
      created: new Date().toISOString(),
    };
    return { ok: true, direction: alert.direction, acc: { ...acc, alerts: [alert, ...acc.alerts] } };
  },

  removeAlert(acc, { id }) {
    return { ok: true, acc: { ...acc, alerts: acc.alerts.filter((a) => a.id !== id) } };
  },

  clearTriggeredAlerts(acc) {
    return { ok: true, acc: { ...acc, alerts: acc.alerts.filter((a) => !a.triggeredAt) } };
  },

  toggleWatch(acc, { symbol }) {
    if (!findStock(symbol)) return fail("Unknown stock.");
    const on = acc.watchlist.includes(symbol);
    return {
      ok: true,
      acc: { ...acc, watchlist: on ? acc.watchlist.filter((s) => s !== symbol) : [...acc.watchlist, symbol] },
    };
  },

  addFunds(acc, { amount }) {
    if (!(amount > 0 && amount <= MAX_TOP_UP)) return fail(`Add between ₹1 and ${inr.format(MAX_TOP_UP)} at a time.`);
    return { ok: true, acc: { ...acc, cash: acc.cash + amount } };
  },

  /** Back to a fresh account. The route passes resetHistory so past orders are deleted too. */
  resetAccount() {
    return { ok: true, acc: freshAccount() };
  },
};
