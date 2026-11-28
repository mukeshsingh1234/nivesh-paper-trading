// Monthly SIP schedule helpers. Dates are local calendar days as "YYYY-MM-DD"
// strings, so they compare correctly as plain strings.

/** SIP dates run from the 1st to the 28th, so every month has the date. */
export const SIP_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

/** Most missed instalments paid in one catch-up, so a long-closed tab can't drain the balance in one go. */
const MAX_CATCH_UP = 12;

const pad = (n) => String(n).padStart(2, "0");

export const toDateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayKey = () => toDateKey(new Date());

const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** The same day of month, one month after `key`. */
export const addMonth = (key, day) => {
  const date = fromKey(key);
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, day));
};

/** The first date on or after `fromKeyStr` that falls on `day` of the month. */
export const nextOnOrAfter = (fromKeyStr, day) => {
  const from = fromKey(fromKeyStr);
  const thisMonth = new Date(from.getFullYear(), from.getMonth(), day);
  return toDateKey(thisMonth >= from ? thisMonth : new Date(from.getFullYear(), from.getMonth() + 1, day));
};

/** "5th", "21st", "28th" */
export const ordinal = (n) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
  return `${n}${tail}`;
};

export const formatDateKey = (key) =>
  fromKey(key).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Adds `amount` rupees of a fund at `nav` to the account's fund holdings map. */
export const addFundUnits = (funds, fundId, amount, nav) => {
  const held = funds[fundId] ?? { units: 0, avgNav: 0 };
  const units = amount / nav;
  const totalUnits = held.units + units;
  return { ...funds, [fundId]: { units: totalUnits, avgNav: (held.units * held.avgNav + amount) / totalUnits } };
};

/**
 * Pays every active SIP instalment due on or before `today`.
 * `navOf(fundId)` gives the NAV to buy at; `makeOrder(...)` builds the history entry.
 * Returns the next account and a list of { type: "paid" | "skipped", sip, units } events.
 * Pure: the same input always gives the same output.
 */
export const processDueSips = (acc, today, navOf, makeOrder) => {
  if (!acc.sips?.length) return { acc, events: [] };
  let next = acc;
  const events = [];

  const sips = acc.sips.map((sip) => {
    if (sip.status !== "ACTIVE") return sip;
    let current = sip;
    for (let i = 0; i < MAX_CATCH_UP && current.nextDate <= today; i += 1) {
      const nav = navOf(sip.fundId);
      if (next.cash >= sip.amount && nav > 0) {
        next = {
          ...next,
          cash: next.cash - sip.amount,
          funds: addFundUnits(next.funds, sip.fundId, sip.amount, nav),
          orders: [makeOrder("BUY", "SIP", sip.fundId, sip.amount / nav, nav), ...next.orders],
        };
        current = { ...current, paid: current.paid + 1 };
        events.push({ type: "paid", sip, units: sip.amount / nav });
      } else {
        current = { ...current, skipped: current.skipped + 1 };
        events.push({ type: "skipped", sip });
      }
      current = { ...current, nextDate: addMonth(current.nextDate, sip.day) };
    }
    // Still behind after the cap: jump to the next future date rather than pay the rest later.
    if (current.nextDate <= today) {
      const upcoming = nextOnOrAfter(today, sip.day);
      current = { ...current, nextDate: upcoming > today ? upcoming : addMonth(upcoming, sip.day) };
    }
    return current;
  });

  return { acc: events.length ? { ...next, sips } : acc, events };
};
