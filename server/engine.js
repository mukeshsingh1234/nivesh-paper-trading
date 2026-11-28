import { FUNDS } from "../src/data/stocks.js";
import { applyAlertHits, applyFills, findAlertHits, findFills, newOrder } from "../src/lib/account.js";
import { processDueSips, todayKey } from "../src/lib/sip.js";
import { market } from "./market.js";
import { stream } from "./stream.js";
import { loadAccount, updateAccount, usersWithDueSips, usersWithOpenItems } from "./store.js";

// Background work that runs whether or not anyone has the app open:
// fill limit orders and fire price alerts on every tick, and pay SIP
// instalments on their dates. Affected users get a live update and a notice.

const SIP_CHECK_MS = 30_000;

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const fundName = (id) => FUNDS.find((f) => f.id === id)?.name ?? id;

const onTick = (quotes) => {
  for (const userId of usersWithOpenItems()) {
    const acc = loadAccount(userId, { withHistory: false });
    const fills = findFills(acc.pending, quotes.stocks);
    const hits = findAlertHits(acc.alerts, quotes.stocks);
    if (fills.length === 0 && hits.length === 0) continue;

    const result = updateAccount(userId, (current) => ({
      ok: true,
      acc: applyAlertHits(applyFills(current, fills), hits),
    }));

    for (const { order, price } of fills) {
      stream.notice(userId, `Limit ${order.side === "BUY" ? "buy" : "sell"} filled: ${order.qty} ${order.symbol} at ${inr.format(price)}`);
    }
    for (const { alert, price } of hits) {
      stream.notice(userId, `${alert.symbol} is ${alert.direction === "ABOVE" ? "above" : "below"} ${inr.format(alert.price)}, now ${inr.format(price)}`, "info");
    }
    stream.account(userId, result.acc);
  }
};

const checkSips = () => {
  const today = todayKey();
  for (const userId of usersWithDueSips(today)) {
    let events = [];
    const result = updateAccount(userId, (acc) => {
      const out = processDueSips(acc, today, market.fundNav, newOrder);
      events = out.events;
      return { ok: true, acc: out.acc };
    });
    for (const e of events) {
      stream.notice(
        userId,
        e.type === "paid"
          ? `SIP paid: ${inr.format(e.sip.amount)} into ${fundName(e.sip.fundId)}`
          : `SIP skipped: not enough balance for ${inr.format(e.sip.amount)} into ${fundName(e.sip.fundId)}`,
        e.type === "paid" ? "success" : "warning",
      );
    }
    if (events.length) stream.account(userId, result.acc);
  }
};

let sipTimer = null;

export const engine = {
  start() {
    market.onTick(onTick);
    checkSips();
    sipTimer = setInterval(checkSips, SIP_CHECK_MS);
  },
  stop() {
    clearInterval(sipTimer);
  },
};
