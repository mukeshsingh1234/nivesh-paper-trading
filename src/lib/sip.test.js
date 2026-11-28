import { describe, expect, it } from "vitest";
import { addFundUnits, addMonth, nextOnOrAfter, ordinal, processDueSips } from "./sip";

const makeOrder = (side, kind, symbol, qty, price) => ({ side, kind, symbol, qty, price, total: qty * price });
const sip = (overrides = {}) => ({
  id: "s1", fundId: "f", amount: 1000, day: 5, status: "ACTIVE", nextDate: "2026-11-05", paid: 0, skipped: 0, ...overrides,
});
const account = (overrides = {}) => ({ cash: 10_000, funds: {}, orders: [], sips: [sip()], ...overrides });

describe("dates", () => {
  it("moves one month on, across a year end", () => {
    expect(addMonth("2026-12-05", 5)).toBe("2027-01-05");
  });

  it("finds the next SIP date on or after a day", () => {
    expect(nextOnOrAfter("2026-11-28", 28)).toBe("2026-11-28");
    expect(nextOnOrAfter("2026-11-28", 3)).toBe("2026-12-03");
    expect(nextOnOrAfter("2027-01-31", 1)).toBe("2027-02-01");
  });

  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal).join(" ")).toBe("1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd");
  });
});

describe("addFundUnits", () => {
  it("averages the NAV across purchases", () => {
    const funds = addFundUnits(addFundUnits({}, "f", 1000, 100), "f", 1000, 50);
    expect(funds.f.units).toBe(30);
    expect(funds.f.avgNav).toBeCloseTo(2000 / 30);
  });
});

describe("processDueSips", () => {
  it("does nothing before the SIP date", () => {
    const acc = account();
    const result = processDueSips(acc, "2026-11-04", () => 100, makeOrder);
    expect(result.events).toEqual([]);
    expect(result.acc).toBe(acc);
  });

  it("pays an instalment on its date and schedules the next month", () => {
    const { acc, events } = processDueSips(account(), "2026-11-05", () => 100, makeOrder);
    expect(events.map((e) => e.type)).toEqual(["paid"]);
    expect(acc.cash).toBe(9000);
    expect(acc.funds.f.units).toBe(10);
    expect(acc.sips[0]).toMatchObject({ paid: 1, nextDate: "2026-12-05" });
    expect(acc.orders[0]).toMatchObject({ kind: "SIP", side: "BUY", symbol: "f" });
  });

  it("catches up missed months and skips when the balance runs out", () => {
    const start = account({ cash: 2500, sips: [sip({ nextDate: "2026-08-05" })] });
    const { acc } = processDueSips(start, "2026-11-28", () => 100, makeOrder);
    expect(acc.sips[0]).toMatchObject({ paid: 2, skipped: 2, nextDate: "2026-12-05" });
    expect(acc.cash).toBe(500);
  });

  it("pays nothing on a second run the same day", () => {
    const once = processDueSips(account(), "2026-11-05", () => 100, makeOrder).acc;
    expect(processDueSips(once, "2026-11-05", () => 100, makeOrder).events).toEqual([]);
  });

  it("stops after 12 catch-up instalments and moves to the next future date", () => {
    const start = account({ cash: 1e9, sips: [sip({ nextDate: "2024-01-05" })] });
    const { acc, events } = processDueSips(start, "2026-11-28", () => 100, makeOrder);
    expect(events).toHaveLength(12);
    expect(acc.sips[0].nextDate).toBe("2026-12-05");
  });

  it("ignores paused SIPs", () => {
    const start = account({ sips: [sip({ status: "PAUSED", nextDate: "2026-01-05" })] });
    expect(processDueSips(start, "2026-11-28", () => 100, makeOrder).events).toEqual([]);
  });
});
