import { db } from "./db.js";
import { FUNDS, INDICES, STOCKS } from "../src/data/stocks.js";
import { generateSeries, seededRandom } from "../src/lib/random.js";
import { RANGES, TICK_MS } from "../src/config.js";

// Simulated market, run on the server so every user sees the same prices and
// limit orders, alerts and SIPs work even when nobody has the app open.
// Each tick moves every price a small random step.

const MAX_DAY_POINTS = 240;
const PERSIST_EVERY_TICKS = 15; // about every 30 seconds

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

const loadSaved = () => {
  const rows = db.prepare("SELECT symbol, price, prev_close, day, updated_at FROM quotes").all();
  return new Map(rows.map((r) => [r.symbol, r]));
};

/** Builds the starting quotes: today's saved prices if any, else a fresh day from the last known price. */
const initialQuotes = () => {
  const saved = loadSaved();
  const quotes = {};
  for (const [group, { items, volatility }] of Object.entries(GROUPS)) {
    quotes[group] = {};
    for (const item of items) {
      const row = saved.get(item.symbol);
      if (row && row.updated_at.slice(0, 10) === today()) {
        quotes[group][item.symbol] = { price: row.price, prevClose: row.prev_close, day: JSON.parse(row.day) };
      } else {
        quotes[group][item.symbol] = freshQuote(item.symbol, row?.price ?? item.price, volatility);
      }
    }
  }
  return quotes;
};

let quotes = initialQuotes();
let tickCount = 0;
const listeners = new Set();

const step = (quote, size) => {
  const price = Math.max(1, quote.price * (1 + (Math.random() - 0.5) * 2 * size));
  const day = quote.day.length >= MAX_DAY_POINTS ? quote.day.slice(1) : quote.day.slice();
  day.push(price);
  return { ...quote, price, day };
};

const persist = () => {
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO quotes (symbol, price, prev_close, day, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET price = excluded.price, prev_close = excluded.prev_close,
      day = excluded.day, updated_at = excluded.updated_at
  `);
  db.exec("BEGIN");
  for (const group of Object.values(quotes)) {
    for (const [symbol, q] of Object.entries(group)) upsert.run(symbol, q.price, q.prevClose, JSON.stringify(q.day), now);
  }
  db.exec("COMMIT");
};

const tick = () => {
  const next = {};
  for (const [group, { step: size }] of Object.entries(GROUPS)) {
    next[group] = Object.fromEntries(Object.entries(quotes[group]).map(([s, q]) => [s, step(q, size)]));
  }
  quotes = next;
  tickCount += 1;
  if (tickCount % PERSIST_EVERY_TICKS === 0) persist();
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
    persist();
  },

  /** `listener(quotes)` after every tick. Returns an unsubscribe function. */
  onTick(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  stockPrice: (symbol) => quotes.stocks[symbol]?.price,
  fundNav: (id) => quotes.funds[id]?.price,

  /** Full state for a client that has just connected. */
  snapshot: () => quotes,

  /** Just the latest prices, sent to clients on every tick. */
  latest: () =>
    Object.fromEntries(
      Object.entries(quotes).map(([group, items]) => [
        group,
        Object.fromEntries(Object.entries(items).map(([s, q]) => [s, q.price])),
      ]),
    ),
};
