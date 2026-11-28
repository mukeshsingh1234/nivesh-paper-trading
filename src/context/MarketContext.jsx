import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { FUNDS, STOCKS } from "../data/stocks";
import { generateSeries } from "../lib/random";
import { RANGES } from "../config";
import { api } from "../services/api";
import { Splash } from "../components/ui";

// Live market from the server. Loads a snapshot, then follows the server's event
// stream: "prices" every tick, plus "account" and "notice" events for this user,
// which other providers can listen to through onEvent().

const MAX_DAY_POINTS = 240;
const historyCache = new Map();
const BASE_PRICE = Object.fromEntries([...STOCKS.map((s) => [s.symbol, s.price]), ...FUNDS.map((f) => [f.id, f.nav])]);

const withChange = (quote) => {
  const change = quote.price - quote.prevClose;
  return { ...quote, change, changePct: (change / quote.prevClose) * 100 };
};

/** Applies one tick of latest prices to a group of quotes. */
const applyPrices = (group, prices) => {
  if (!prices) return group;
  const next = { ...group };
  for (const [symbol, price] of Object.entries(prices)) {
    const q = next[symbol];
    if (!q) continue;
    const day = q.day.length >= MAX_DAY_POINTS ? q.day.slice(1) : q.day.slice();
    day.push(price);
    next[symbol] = { ...q, price, day };
  }
  return next;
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
  const [market, setMarket] = useState(null); // { stocks, funds, indices }
  const [error, setError] = useState("");
  const [live, setLive] = useState(true);
  const listeners = useRef(new Map()); // event type -> Set of callbacks

  useEffect(() => {
    let alive = true;
    let source = null;

    api("/market")
      .then((snapshot) => {
        if (!alive) return;
        setMarket(snapshot);
        source = new EventSource("/api/stream");
        source.addEventListener("open", () => setLive(true));
        source.addEventListener("error", () => setLive(false));
        source.addEventListener("prices", (e) => {
          const prices = JSON.parse(e.data);
          setMarket((m) => ({
            stocks: applyPrices(m.stocks, prices.stocks),
            funds: applyPrices(m.funds, prices.funds),
            indices: applyPrices(m.indices, prices.indices),
          }));
          listeners.current.get("prices")?.forEach((fn) => fn(prices));
        });
        for (const type of ["account", "notice"]) {
          source.addEventListener(type, (e) => {
            const data = JSON.parse(e.data);
            listeners.current.get(type)?.forEach((fn) => fn(data));
          });
        }
      })
      .catch((err) => alive && setError(err.message));

    return () => {
      alive = false;
      source?.close();
    };
  }, []);

  /** Listen for a server event ("prices", "account" or "notice"). Returns an unsubscribe function. */
  const onEvent = useCallback((type, fn) => {
    if (!listeners.current.has(type)) listeners.current.set(type, new Set());
    listeners.current.get(type).add(fn);
    return () => listeners.current.get(type).delete(fn);
  }, []);

  const stocks = market?.stocks;
  const funds = market?.funds;
  const indices = market?.indices;

  const getQuote = useCallback((symbol) => (stocks?.[symbol] ? withChange(stocks[symbol]) : null), [stocks]);
  const getFund = useCallback((id) => (funds?.[id] ? withChange(funds[id]) : null), [funds]);
  const getIndex = useCallback((symbol) => withChange(indices[symbol]), [indices]);

  const getHistory = useCallback((symbol, range) => {
    if (stocks?.[symbol]) return historyFor(symbol, stocks[symbol], range, 1);
    if (funds?.[symbol]) return historyFor(symbol, funds[symbol], range, 0.35);
    return [];
  }, [stocks, funds]);

  if (error) return <Splash title="Couldn't load the market">{error}</Splash>;
  if (!market) return <Splash title="Loading market…" />;

  return (
    <MarketContext.Provider value={{ getQuote, getFund, getIndex, getHistory, onEvent, live }}>
      {children}
    </MarketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useMarket = () => useContext(MarketContext);
