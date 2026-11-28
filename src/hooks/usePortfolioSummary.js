import { FUNDS, STOCKS } from "../data/stocks";
import { useMarket } from "../context/MarketContext";
import { usePortfolio } from "../context/PortfolioContext";

const pct = (part, whole) => (whole ? (part / whole) * 100 : 0);

/** Values every stock and fund holding at live prices and totals the portfolio. */
export default function usePortfolioSummary() {
  const { getQuote, getFund } = useMarket();
  const { holdings, funds, pending, cash } = usePortfolio();

  const rows = Object.entries(holdings).map(([symbol, { qty, avgPrice }]) => {
    const stock = STOCKS.find((s) => s.symbol === symbol);
    const quote = getQuote(symbol);
    const invested = qty * avgPrice;
    const current = qty * quote.price;
    return {
      stock, quote, qty, avgPrice, invested, current,
      pnl: current - invested,
      pnlPct: pct(current - invested, invested),
      dayPnl: qty * quote.change,
    };
  }).sort((a, b) => b.current - a.current);

  const fundRows = Object.entries(funds).map(([id, { units, avgNav }]) => {
    const fund = FUNDS.find((f) => f.id === id);
    const quote = getFund(id);
    const invested = units * avgNav;
    const current = units * quote.price;
    return {
      fund, quote, units, avgNav, invested, current,
      pnl: current - invested,
      pnlPct: pct(current - invested, invested),
      dayPnl: units * quote.change,
    };
  }).sort((a, b) => b.current - a.current);

  const all = [...rows, ...fundRows];
  const invested = all.reduce((sum, r) => sum + r.invested, 0);
  const current = all.reduce((sum, r) => sum + r.current, 0);
  const dayPnl = all.reduce((sum, r) => sum + r.dayPnl, 0);
  const reserved = pending.filter((p) => p.side === "BUY").reduce((sum, p) => sum + p.qty * p.limit, 0);

  return {
    rows,
    fundRows,
    hasInvestments: all.length > 0,
    cash,
    reserved, // cash set aside for pending buy limits
    invested,
    current,
    pnl: current - invested,
    pnlPct: pct(current - invested, invested),
    dayPnl,
    dayPnlPct: pct(dayPnl, current - dayPnl),
  };
}
