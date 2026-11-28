import { describe, expect, it } from "vitest";
import {
  addShares,
  applyAlertHits,
  applyFills,
  findAlertHits,
  findFills,
  freshAccount,
  removeShares,
  reservedShares,
} from "./account";

const account = (overrides = {}) => ({ ...freshAccount(), ...overrides });

describe("holdings", () => {
  it("averages the price when buying more of a stock", () => {
    const acc = account({ holdings: { TCS: { qty: 2, avgPrice: 100 } } });
    expect(addShares(acc, "TCS", 2, 200).TCS).toEqual({ qty: 4, avgPrice: 150 });
  });

  it("removes a holding entirely when every share is sold", () => {
    const acc = account({ holdings: { TCS: { qty: 3, avgPrice: 100 }, ITC: { qty: 1, avgPrice: 400 } } });
    expect(removeShares(acc, "TCS", 3)).toEqual({ ITC: { qty: 1, avgPrice: 400 } });
  });

  it("keeps the average price on a partial sale", () => {
    const acc = account({ holdings: { TCS: { qty: 5, avgPrice: 120 } } });
    expect(removeShares(acc, "TCS", 2).TCS).toEqual({ qty: 3, avgPrice: 120 });
  });

  it("counts only shares held back by pending sell limits", () => {
    const pending = [
      { id: "1", side: "SELL", symbol: "TCS", qty: 2, limit: 1 },
      { id: "2", side: "BUY", symbol: "TCS", qty: 5, limit: 1 },
      { id: "3", side: "SELL", symbol: "ITC", qty: 4, limit: 1 },
    ];
    expect(reservedShares(pending, "TCS")).toBe(2);
  });
});

describe("limit orders", () => {
  const buy = { id: "b", side: "BUY", symbol: "TCS", qty: 2, limit: 100 };
  const sell = { id: "s", side: "SELL", symbol: "ITC", qty: 1, limit: 500 };

  it("fills a buy at or below its limit and a sell at or above it", () => {
    expect(findFills([buy, sell], { TCS: { price: 100.01 }, ITC: { price: 499.99 } })).toHaveLength(0);
    const fills = findFills([buy, sell], { TCS: { price: 100 }, ITC: { price: 510 } });
    expect(fills.map((f) => f.order.id)).toEqual(["b", "s"]);
  });

  it("returns reserved cash above the fill price on a buy", () => {
    // 2 × 100 was reserved when the order was placed; it fills at 95.
    const acc = account({ cash: 1000, pending: [buy] });
    const next = applyFills(acc, [{ order: buy, price: 95 }]);
    expect(next.cash).toBe(1010);
    expect(next.holdings.TCS).toEqual({ qty: 2, avgPrice: 95 });
    expect(next.pending).toEqual([]);
    expect(next.orders[0]).toMatchObject({ side: "BUY", kind: "LIMIT", qty: 2, price: 95, total: 190 });
  });

  it("pays out the sale and removes the shares on a sell", () => {
    const acc = account({ cash: 0, holdings: { ITC: { qty: 1, avgPrice: 400 } }, pending: [sell] });
    const next = applyFills(acc, [{ order: sell, price: 510 }]);
    expect(next.cash).toBe(510);
    expect(next.holdings).toEqual({});
  });

  it("never fills the same order twice", () => {
    const acc = account({ cash: 1000, pending: [buy] });
    const once = applyFills(acc, [{ order: buy, price: 95 }]);
    expect(applyFills(once, [{ order: buy, price: 95 }])).toBe(once);
  });
});

describe("price alerts", () => {
  const above = { id: "a", symbol: "TCS", direction: "ABOVE", price: 110 };
  const below = { id: "b", symbol: "TCS", direction: "BELOW", price: 90 };

  it("fires when the price crosses the alert level", () => {
    expect(findAlertHits([above, below], { TCS: { price: 100 } })).toHaveLength(0);
    expect(findAlertHits([above, below], { TCS: { price: 110 } }).map((h) => h.alert.id)).toEqual(["a"]);
    expect(findAlertHits([above, below], { TCS: { price: 89 } }).map((h) => h.alert.id)).toEqual(["b"]);
  });

  it("marks a hit alert once and ignores it afterwards", () => {
    const acc = account({ alerts: [above] });
    const next = applyAlertHits(acc, [{ alert: above, price: 112 }]);
    expect(next.alerts[0]).toMatchObject({ triggeredPrice: 112 });
    expect(next.alerts[0].triggeredAt).toBeTruthy();
    expect(findAlertHits(next.alerts, { TCS: { price: 200 } })).toHaveLength(0);
  });
});
