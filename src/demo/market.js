import { FUNDS, INDICES, STOCKS } from "../data/stocks.js";
import { generateSeries, seededRandom } from "../lib/random.js";
import { RANGES, TICK_MS } from "../config.js";

// Browser copy of server/market.js for the live demo (GitHub Pages has no server).
// Same price model and the same interface; prices live in memory instead of SQLite.
// vite.config.js points server/actions.js at this file in the browser build.

const MAX_DAY_POINTS = 240;

const GROUPS = {
  stocks: { items: STOCKS, step: 0.0012, volatility: RANGES["1D"].volatility },
  funds: { items: FUNDS.map((f) => ({ symbol: f.id, price: f.nav })), step: 0.0003, volatility: RANGES["1D"].volatility / 3 },
  indices: { items: INDICES, step: 0.0004, volatility: RANGES["1D"].volatility },
};

const today = () => new Date().toISOString().slice(0, 10);

const freshQuote = (symbol, price, volatility) => {
  const day = generateSeries(`${symbol}-1D-${today()}`, price, RANGES["1D"].points, volatility);
  const gap = (seededRandom(`${symbol}-gap-${today()}`)() - 0.5) * volatility * 4;
  return { price, prevClose: day[0] / (1 + gap), day };
};

let quotes = Object.fromEntries(
  Object.entries(GROUPS).map(([group, { items, volatility }]) => [
    group,
    Object.fromEntries(items.map((item) => [item.symbol, freshQuote(item.symbol, item.price, volatility)])),
  ]),
);

const listeners = new Set();

const step = (quote, size) => {
  const price = Math.max(1, quote.price * (1 + (Math.random() - 0.5) * 2 * size));
  const day = quote.day.length >= MAX_DAY_POINTS ? quote.day.slice(1) : quote.day.slice();
  day.push(price);
  return { ...quote, price, day };
};

const tick = () => {
  const next = {};
  for (const [group, { step: size }] of Object.entries(GROUPS)) {
    next[group] = Object.fromEntries(Object.entries(quotes[group]).map(([s, q]) => [s, step(q, size)]));
  }
  quotes = next;
  for (const listener of listeners) {
    try {
      listener(quotes);
    } catch (error) {
      console.error("Tick listener failed:", error);
    }
  }
};

let timer = null;

export const market = {
  start() {
    if (!timer) timer = setInterval(tick, TICK_MS);
  },
  stop() {
    clearInterval(timer);
    timer = null;
  },
  onTick(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  stockPrice: (symbol) => quotes.stocks[symbol]?.price,
  fundNav: (id) => quotes.funds[id]?.price,
  snapshot: () => quotes,
  latest: () =>
    Object.fromEntries(
      Object.entries(quotes).map(([group, items]) => [
        group,
        Object.fromEntries(Object.entries(items).map(([s, q]) => [s, q.price])),
      ]),
    ),
};
