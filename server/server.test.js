// Runs against a fresh in-memory database (DB_PATH=":memory:" in vite.config.js).
import { describe, expect, it } from "vitest";
import { actions } from "./actions.js";
import { checkLogin, createSession, registerUser } from "./auth.js";
import { db } from "./db.js";
import { market } from "./market.js";
import { loadAccount, updateAccount } from "./store.js";

const newUser = async (email = `u${Math.random()}@example.com`) =>
  (await registerUser({ name: "Test User", email, password: "password123" })).user;

describe("auth", () => {
  it("registers, rejects duplicates and checks passwords", async () => {
    const user = await newUser("a@example.com");
    expect(user.email).toBe("a@example.com");
    expect((await registerUser({ name: "Again", email: "A@Example.com", password: "password123" })).ok).toBe(false);
    expect((await checkLogin({ email: "a@example.com", password: "password123" })).ok).toBe(true);
    expect((await checkLogin({ email: "a@example.com", password: "wrong-password" })).ok).toBe(false);
  });

  it("stores only hashes of passwords and session tokens", async () => {
    const user = await newUser();
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id);
    expect(row.password_hash).toMatch(/^scrypt\$/);
    const { token } = createSession(user.id);
    expect(db.prepare("SELECT 1 FROM sessions WHERE token_hash = ?").get(token)).toBeUndefined();
  });
});

describe("account actions", () => {
  it("buys at the server's price and saves the result", async () => {
    const user = await newUser();
    const price = market.stockPrice("TCS");
    const result = updateAccount(user.id, (acc) => actions.buy(acc, { symbol: "TCS", qty: 2, price: 1 }));
    expect(result.ok).toBe(true);
    expect(result.price).toBe(price); // the client's price of 1 is ignored

    const saved = loadAccount(user.id);
    expect(saved.holdings.TCS).toEqual({ qty: 2, avgPrice: price });
    expect(saved.cash).toBeCloseTo(100000 - 2 * price);
    expect(saved.orders).toHaveLength(1);
  });

  it("refuses to sell more than you hold and changes nothing", async () => {
    const user = await newUser();
    const result = updateAccount(user.id, (acc) => actions.sell(acc, { symbol: "TCS", qty: 1 }));
    expect(result).toEqual({ ok: false, error: "You can sell up to 0 shares." });
    expect(loadAccount(user.id).cash).toBe(100000);
  });

  it("reserves cash for a buy limit and returns it on cancel", async () => {
    const user = await newUser();
    const placed = updateAccount(user.id, (acc) => actions.placeLimit(acc, { side: "BUY", symbol: "ITC", qty: 10, limit: 100 }));
    expect(placed.acc.cash).toBe(99000);
    const id = placed.acc.pending[0].id;
    const cancelled = updateAccount(user.id, (acc) => actions.cancelPending(acc, { id }));
    expect(cancelled.acc.cash).toBe(100000);
    expect(cancelled.acc.pending).toEqual([]);
  });

  it("starts a SIP with a first instalment and keeps order history across actions", async () => {
    const user = await newUser();
    updateAccount(user.id, (acc) => actions.buy(acc, { symbol: "INFY", qty: 1 }));
    const sip = updateAccount(user.id, (acc) => actions.startSip(acc, { fundId: "hdfc-mid", amount: 1000, day: 5, payNow: true }));
    expect(sip.paidNow).toBe(true);
    expect(sip.acc.sips).toHaveLength(1);
    expect(sip.acc.funds["hdfc-mid"].units).toBeGreaterThan(0);
    expect(sip.acc.orders.map((o) => o.kind)).toEqual(["SIP", "MARKET"]);
  });

  it("resets the account and its history", async () => {
    const user = await newUser();
    updateAccount(user.id, (acc) => actions.buy(acc, { symbol: "INFY", qty: 1 }));
    const reset = updateAccount(user.id, (acc) => actions.resetAccount(acc), { resetHistory: true });
    expect(reset.acc.cash).toBe(100000);
    expect(reset.acc.holdings).toEqual({});
    expect(reset.acc.orders).toEqual([]);
  });

  it("deletes everything with the user", async () => {
    const user = await newUser();
    updateAccount(user.id, (acc) => actions.buy(acc, { symbol: "INFY", qty: 1 }));
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    expect(db.prepare("SELECT COUNT(*) n FROM orders WHERE user_id = ?").get(user.id).n).toBe(0);
    expect(loadAccount(user.id)).toBeNull();
  });
});
