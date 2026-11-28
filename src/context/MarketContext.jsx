import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { FUNDS, INDICES, STOCKS } from "../data/stocks";
import { generateSeries, seededRandom } from "../lib/random";
import { RANGES, TICK_MS } from "../config";

// Simulated market: every TICK_MS each price takes a small random step.
// Swap this file for a real data feed (a broker API's WebSocket) later;
// the rest of the app only uses getQuote / getFund / getIndex / getHistory.

const MAX_DAY_POINTS = 240;
const historyCache = new Map();

// Funds are keyed by id and priced by NAV; give them the same shape as stocks.
const FUND_ITEMS = FUNDS.map((f) => ({ symbol: f.id, price: f.nav }));
const BASE_PRICE = Object.fromEntries([...STOCKS, ...FUND_ITEMS].map((i) => [i.symbol, i.price]));

const createQuote = (item, volatility) => {
  const day = generateSeries(`${item.symbol}-1D`, item.price, RANGES["1D"].points, volatility);
  const gap = (seededRandom(`${item.symbol}-gap`)() - 0.5) * volatility * 4;
  return { price: item.price, prevClose: day[0] / (1 + gap), day };
};

const createAll = (items, volatility = RANGES["1D"].volatility) =>
  Object.fromEntries(items.map((item) => [item.symbol, createQuote(item, volatility)]));

const step = (quote, size) => {
  const price = Math.max(1, quote.price * (1 + (Math.random() - 0.5) * 2 * size));
  return { ...quote, price, day: [...quote.day.slice(-(MAX_DAY_POINTS - 1)), price] };
};

const stepAll = (quotes, size) =>
  Object.fromEntries(Object.entries(quotes).map(([symbol, quote]) => [symbol, step(quote, size)]));

const withChange = (quote) => {
  const change = quote.price - quote.prevClose;
  return { ...quote, change, changePct: (change / quote.prevClose) * 100 };
};

/** Long-range history that ends at the live price. Funds move about a third as much as stocks. */
const historyFor = (symbol, quote, range, scale) => {
  if (range === "1D") return quote.day;
  const key = `${symbol}-${range}`;
  if (!historyCache.has(key)) {
    const { points, volatility } = RANGES[range];
    historyCache.set(key, generateSeries(key, BASE_PRICE[symbol], points, volatility * scale));
  }
  return [...historyCache.get(key).slice(0, -1), quote.price];
};

const MarketContext = createContext(null);

export function MarketProvider({ children }) {
  const [quotes, setQuotes] = useState(() => createAll(STOCKS));
  const quotesRef = useRef(quotes);
  const listeners = useRef(new Set());
  const [fundQuotes, setFundQuotes] = useState(() => createAll(FUND_ITEMS, RANGES["1D"].volatility / 3));
  const fundQuotesRef = useRef(fundQuotes);
  const [indexQuotes, setIndexQuotes] = useState(() => createAll(INDICES));

  useEffect(() => {
    const timer = setInterval(() => {
      const next = stepAll(quotesRef.current, 0.0012);
      quotesRef.current = next;
      setQuotes(next);
      listeners.current.forEach((listener) => listener(next));
      const nextFunds = stepAll(fundQuotesRef.current, 0.0003);
      fundQuotesRef.current = nextFunds;
      setFundQuotes(nextFunds);
      setIndexQuotes((current) => stepAll(current, 0.0004));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  /** Call `listener(quotes)` after every stock price tick. Returns an unsubscribe function. */
  const onTick = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);

  /** Latest NAV right now, for use outside render (timers, event handlers). */
  const latestNav = useCallback((id) => fundQuotesRef.current[id]?.price ?? 0, []);

  const getQuote = useCallback((symbol) => {
    const quote = quotes[symbol];
    return quote ? withChange(quote) : null;
  }, [quotes]);

  /** A fund's live NAV, in the same shape as a stock quote (price = NAV). */
  const getFund = useCallback((id) => {
    const quote = fundQuotes[id];
    return quote ? withChange(quote) : null;
  }, [fundQuotes]);

  const getIndex = useCallback((symbol) => withChange(indexQuotes[symbol]), [indexQuotes]);

  const getHistory = useCallback((symbol, range) => {
    if (quotes[symbol]) return historyFor(symbol, quotes[symbol], range, 1);
    if (fundQuotes[symbol]) return historyFor(symbol, fundQuotes[symbol], range, 0.35);
    return [];
  }, [quotes, fundQuotes]);

  return (
    <MarketContext.Provider value={{ getQuote, getFund, getIndex, getHistory, onTick, latestNav }}>
      {children}
    </MarketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useMarket = () => useContext(MarketContext);
