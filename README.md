# Nivesh · paper trading

A practice investing app for Indian stocks and mutual funds, with a Node.js
backend and a SQLite database. Prices are simulated and every trade uses
virtual money, so nothing here is real or investment advice.

## Try it

**Live test link:** https://a61a6c0ab25dee.app.lhr.life

Create an account (any email and an 8+ character password) and start trading with
₹1,00,000 of virtual money. This link is a temporary tunnel to the developer's
computer, so it only works while that machine is running and it may change. For a
permanent link, deploy your own copy:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/mukeshsingh1234/nivesh-paper-trading)

Sign in to Render with GitHub, press **Deploy**, and in a few minutes you get a URL
like `https://nivesh-paper-trading.onrender.com`. On the free plan the database
resets when the service restarts or sleeps; see `render.yaml` for a lasting setup.

## Run it

Needs Node.js 22.13 or newer (SQLite is built in, so there's nothing else to install).

```bash
npm install
npm run dev      # API on :4000 and the web app on http://localhost:5173
npm test         # unit and server tests (in-memory database)
npm run lint
npm start        # production: builds the web app, then serves everything from :4000
```

The database file is created at `server/data/nivesh.db` on first run (git ignores it).
Delete that file to start over with no users. Environment variables:

| Variable | Default | |
|---|---|---|
| `PORT` | `4000` | API port |
| `DB_PATH` | `server/data/nivesh.db` | SQLite file (`:memory:` for a throwaway database) |
| `NODE_ENV` | | Set to `production` to mark the session cookie `Secure` (needs HTTPS) |
| `TRUST_PROXY` | `loopback` | Which proxy may set the visitor's address (`1` behind one load balancer, as on Render) |

## What you can do

- **Accounts**: register and sign in. Passwords are hashed with scrypt, and sessions
  are random tokens in an httpOnly cookie (the database stores only their hashes).
  Sign-in and sign-up are rate-limited.
- **Live market**: the server simulates prices for everyone and streams them to the
  browser (server-sent events) every 2 seconds. Prices are saved, so a restart picks
  up where it left off.
- **Trade**: market orders fill at the server's price. Limit orders reserve cash or
  shares and fill on the server when the price gets there, even if the app is closed.
- **Mutual funds**: NAV charts, one-time investments, redemptions, and **monthly SIPs**
  that the server pays on their dates (skipped if your balance is short).
- **Price alerts**: checked on the server; you get a pop-up when you're online.
- **Portfolio**: value, today's P&L, allocation, holdings, SIPs, open orders,
  and order history with CSV export. Changes show up live in all your open tabs.
- Light and dark themes ("Teal & ink"); all colours are in `src/index.css`.

## Where things live

| Path | What |
|---|---|
| `server/index.js` | Express app: routes, live stream, serves `dist/` in production |
| `server/db.js` | SQLite schema |
| `server/market.js` | Price simulator |
| `server/engine.js` | Fills limit orders, fires alerts, pays SIPs |
| `server/actions.js` | Account actions and their validation |
| `server/store.js` | Loads and saves accounts |
| `server/auth.js` | Passwords, sessions, auth middleware |
| `src/lib/` | Rules shared by server and browser (account, SIP schedule, formatting) |
| `src/context/` | Browser state: auth, live market, account |
| `src/pages/`, `src/components/` | Screens and shared pieces |
| `src/data/stocks.js` | Sample stocks, indices, funds and news |

## API

All account routes need a session cookie. Errors come back as `{ "error": "message" }`.

| Method | Path | |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` |
| POST | `/api/auth/login` | `{ email, password }` |
| POST | `/api/auth/logout` | |
| GET | `/api/auth/me` | Current user or `null` |
| DELETE | `/api/auth/account` | Delete the account and all its data |
| GET | `/api/market` | Current quotes with today's price series |
| GET | `/api/stream` | Server-sent events: `prices`, `account`, `notice` |
| GET | `/api/account` | The full paper account |
| POST | `/api/account/:action` | `buy`, `sell`, `placeLimit`, `cancelPending`, `investFund`, `redeemFund`, `startSip`, `pauseSip`, `resumeSip`, `cancelSip`, `addAlert`, `removeAlert`, `clearTriggeredAlerts`, `toggleWatch`, `addFunds`, `resetAccount` |
