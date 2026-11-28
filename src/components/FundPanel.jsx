import { useState } from "react";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import { formatINR, formatINRWhole } from "../lib/format";
import { SIP_DAYS, formatDateKey, ordinal } from "../lib/sip";

const QUICK = [1000, 5000, 10000];
const defaultAmount = (fund) => String(Math.max(fund.minSip, 1000));
const PLANS = { ONCE: "One-time", SIP: "Monthly SIP" };

/**
 * Invest / Redeem box for one mutual fund. One-time investments and SIP
 * instalments buy units at the live simulated NAV.
 */
export default function FundPanel({ fund, nav }) {
  const { cash, funds, investFund, redeemFund, startSip } = usePortfolio();
  const showToast = useToast();
  const [mode, setMode] = useState("INVEST");
  const [plan, setPlan] = useState("ONCE");
  const [todayDate] = useState(() => new Date().getDate());
  const [sipDay, setSipDay] = useState(Math.min(todayDate, 28));
  const [payNow, setPayNow] = useState(true);
  const [amountText, setAmountText] = useState(() => defaultAmount(fund));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const held = funds[fund.id];
  const heldValue = held ? held.units * nav : 0;
  const amount = Number(amountText);
  const isInvest = mode === "INVEST";
  const isSip = isInvest && plan === "SIP";
  const todayIsSipDay = todayDate === sipDay;

  const choose = (next) => {
    setMode(next);
    setError("");
    setAmountText(next === "INVEST" ? defaultAmount(fund) : "");
  };

  const run = async (all) => {
    setBusy(true);
    const result = await (isSip
      ? startSip(fund, amount, sipDay, payNow)
      : isInvest ? investFund(fund, amount) : redeemFund(fund, amount, all));
    setBusy(false);
    if (isSip) {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError("");
      showToast(`SIP started: ${formatINR(amount)} on the ${ordinal(sipDay)} of each month${result.paidNow ? ". First instalment paid today" : ""}. Next on ${formatDateKey(result.nextDate)}.`);
      return;
    }

    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    if (!isInvest) {
      setAmountText("");
      if (all) setMode("INVEST");
    }
    showToast(isInvest
      ? `Invested ${formatINR(amount)} in ${fund.name} (${result.units.toFixed(3)} units)`
      : `Redeemed ${formatINR(result.amount)} from ${fund.name}`);
  };

  return (
    <form className="card trade-panel" onSubmit={(e) => { e.preventDefault(); run(false); }}>
      <div className="segmented" role="tablist" aria-label="Fund action">
        {[["INVEST", "Invest"], ["REDEEM", "Redeem"]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            disabled={key === "REDEEM" && !held}
            title={key === "REDEEM" && !held ? "You don't hold this fund yet" : undefined}
            className={`segment ${mode === key ? `active ${key === "INVEST" ? "buy" : "sell"}` : ""}`}
            onClick={() => choose(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {isInvest && (
        <div className="order-types" role="radiogroup" aria-label="Investment plan">
          {Object.entries(PLANS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={plan === key}
              className={`chip ${plan === key ? "active" : ""}`}
              onClick={() => { setPlan(key); setError(""); }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <label className="field-label" htmlFor="fund-amount">{isSip ? "Monthly amount (₹)" : "Amount (₹)"}</label>
      <input
        id="fund-amount"
        className="input amount-input"
        inputMode="decimal"
        placeholder={isInvest ? `Min. ${formatINRWhole(fund.minSip)}` : `Up to ${formatINR(heldValue)}`}
        value={amountText}
        onChange={(e) => { setError(""); setAmountText(e.target.value.replace(/[^0-9.]/g, "")); }}
      />

      {isInvest && (
        <div className="chips">
          {QUICK.map((q) => (
            <button key={q} type="button" className="chip" onClick={() => { setError(""); setAmountText(String(q)); }}>
              {formatINRWhole(q)}
            </button>
          ))}
        </div>
      )}

      {isSip && (
        <>
          <label className="field-label" htmlFor="sip-day">SIP date</label>
          <select id="sip-day" className="input" value={sipDay} onChange={(e) => setSipDay(Number(e.target.value))}>
            {SIP_DAYS.map((d) => <option key={d} value={d}>{ordinal(d)} of every month</option>)}
          </select>
          <label className="check">
            <input
              type="checkbox"
              checked={payNow || todayIsSipDay}
              disabled={todayIsSipDay}
              onChange={(e) => setPayNow(e.target.checked)}
            />
            <span>{todayIsSipDay ? "Today is the SIP date, so the first instalment is paid now" : "Pay the first instalment today"}</span>
          </label>
        </>
      )}

      <dl className="trade-rows">
        <div><dt>Current NAV</dt><dd>{formatINR(nav)}</dd></div>
        <div className="total">
          <dt>{isSip ? "Approx. units each month" : isInvest ? "Approx. units" : "Approx. units sold"}</dt>
          <dd>{amount > 0 ? (amount / nav).toFixed(3) : "0.000"}</dd>
        </div>
      </dl>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className={`btn btn-block ${isInvest ? "btn-buy" : "btn-sell"}`} disabled={busy}>
        {isSip ? "Start SIP" : isInvest ? "Invest now" : "Redeem"}
      </button>
      {!isInvest && held && (
        <button type="button" className="btn btn-soft btn-block" onClick={() => run(true)} disabled={busy}>
          Redeem all · {formatINR(heldValue)}
        </button>
      )}

      <p className="trade-footnote">
        {isSip
          ? <>Instalments are skipped if your balance is short on the SIP date.</>
          : isInvest
            ? <>Available: <strong>{formatINR(cash)}</strong> · one-time investment</>
            : <>You hold <strong>{held ? held.units.toFixed(3) : 0}</strong> units</>}
      </p>
    </form>
  );
}
