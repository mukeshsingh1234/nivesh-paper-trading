# Nivesh · paper trading

A practice investing app for Indian stocks and mutual funds. Prices are simulated
and every trade uses virtual money, so nothing here is real or investment advice.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint
```

## What you can do

- **Accounts**: register, sign in, or continue as guest. Each account has its own
  practice portfolio. Accounts live only in this browser (no server). Passwords are
  hashed with PBKDF2, but this is a practice app, so don't reuse a real password.
  The guest account keeps any data saved before accounts existed.
- **Explore**: market indices, top gainers and losers, your watchlist and sample news.
- **Stocks**: filter by sector, sort, and open any stock for a live chart (1D–5Y).
- **Trade**: market orders fill instantly. Limit orders wait until the price reaches
  your limit. A buy limit sets its amount aside from your balance, and a sell limit
  holds back its shares. You can cancel open orders from the stock page or the portfolio.
- **Mutual funds**: open a fund to see its NAV chart, make a one-time investment,
  or redeem part or all of it.
- **Monthly SIPs**: pick an amount and a date (1st–28th). Instalments follow the real
  calendar. Missed dates are caught up when you next open the app (up to 12 at once),
  and an instalment is skipped if your balance is short. SIPs can be paused, resumed or cancelled.
- **Price alerts**: set a price on any stock's page and get a pop-up when the price
  reaches it. All alerts are listed on the Watchlist page.
- **Portfolio**: current value, today's P&L, an allocation bar (cash included),
  stock and fund holdings, SIPs, open orders and order history (with CSV export).
  You can add virtual money or reset.
- Light and dark themes. Everything is saved in this browser's localStorage.

## Where things live

| Path | What |
|---|---|
| `src/config.js` | App name, starting cash, tick speed, chart ranges |
| `src/data/stocks.js` | Sample stocks, indices, funds and news |
| `src/context/MarketContext.jsx` | Price simulator (swap for a real feed later) |
| `src/context/PortfolioContext.jsx` | Account: cash, holdings, funds, limit orders |
| `src/pages/` | One file per screen |
| `src/components/` | Shared pieces: charts, trade and fund panels, layout |
| `src/index.css`, `src/styles/app.css` | Theme tokens, then all app styles |
