import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useMarket } from "./MarketContext";
import { useToast } from "./ToastContext";
import { reservedShares } from "../lib/account";
import { api, attempt } from "../services/api";
import { Splash } from "../components/ui";

// The signed-in user's paper account, held by the server. Every action is an API
// call that returns the updated account; the server also pushes updates (limit
// fills, alerts, SIP instalments, changes from other tabs) over the event stream.
// Actions resolve to { ok: true, ...details } or { ok: false, error }.

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const { onEvent } = useMarket();
  const showToast = useToast();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api("/account")
      .then((data) => alive && setAccount(data.account))
      .catch((err) => alive && setError(err.message));
    return () => { alive = false; };
  }, []);

  useEffect(() => onEvent("account", setAccount), [onEvent]);
  useEffect(() => onEvent("notice", ({ message, kind }) => showToast(message, kind)), [onEvent, showToast]);

  /** POSTs an account action; on success stores the returned account. */
  const run = useCallback(async (action, body = {}) => {
    const result = await attempt(() => api(`/account/${action}`, { method: "POST", body }));
    if (result.ok) setAccount(result.account);
    return result;
  }, []);

  /** For actions with no form to show an error in. */
  const runQuietly = useCallback(async (action, body) => {
    const result = await run(action, body);
    if (!result.ok) showToast(result.error, "warning");
    return result;
  }, [run, showToast]);

  if (error) return <Splash title="Couldn't load your account">{error}</Splash>;
  if (!account) return <Splash title="Loading your portfolio…" />;

  const value = {
    ...account,
    sellableQty: (symbol) => (account.holdings[symbol]?.qty ?? 0) - reservedShares(account.pending, symbol),
    buy: (symbol, qty) => run("buy", { symbol, qty }),
    sell: (symbol, qty) => run("sell", { symbol, qty }),
    placeLimit: (side, symbol, qty, limit) => run("placeLimit", { side, symbol, qty, limit }),
    cancelPending: (id) => runQuietly("cancelPending", { id }),
    investFund: (fund, amount) => run("investFund", { fundId: fund.id, amount }),
    redeemFund: (fund, amount, all = false) => run("redeemFund", { fundId: fund.id, amount, all }),
    startSip: (fund, amount, day, payNow) => run("startSip", { fundId: fund.id, amount, day, payNow }),
    pauseSip: (id) => runQuietly("pauseSip", { id }),
    resumeSip: (id) => runQuietly("resumeSip", { id }),
    cancelSip: (id) => runQuietly("cancelSip", { id }),
    addAlert: (symbol, price) => run("addAlert", { symbol, price }),
    removeAlert: (id) => runQuietly("removeAlert", { id }),
    clearTriggeredAlerts: () => runQuietly("clearTriggeredAlerts"),
    addFunds: (amount) => runQuietly("addFunds", { amount }),
    toggleWatch: (symbol) => runQuietly("toggleWatch", { symbol }),
    resetAccount: () => runQuietly("resetAccount"),
  };

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePortfolio = () => useContext(PortfolioContext);
