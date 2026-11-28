import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";

const TYPES = { MARKET: "Market", LIMIT: "Limit" };

/** Prices move in 5-paise ticks on Indian exchanges. */
const toTick = (price) => (Math.round(price * 20) / 20).toFixed(2);

/**
 * Buy / Sell box for one stock. Market orders fill instantly at the current
 * simulated price; limit orders wait until the price reaches the limit.
 */
export default function TradePanel({ stock, price }) {
  const { cash, buy, sell, placeLimit, sellableQty } = usePortfolio();
  const showToast = useToast();
  const [side, setSide] = useState("BUY");
  const [type, setType] = useState("MARKET");
  const [qtyText, setQtyText] = useState("1");
  const [limitText, setLimitText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const qty = Number(qtyText);
  const limit = Number(limitText);
  const isBuy = side === "BUY";
  const isLimit = type === "LIMIT";
  const orderPrice = isLimit && limit > 0 ? limit : price;
  const canSell = sellableQty(stock.symbol);
  const maxBuy = Math.floor(cash / orderPrice);
  const amount = Number.isFinite(qty) ? qty * orderPrice : 0;

  const changeQty = (next) => {
    setError("");
    setQtyText(String(Math.max(1, next)));
  };

  const chooseType = (next) => {
    setType(next);
    setError("");
    if (next === "LIMIT" && !limitText) setLimitText(toTick(price));
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const result = await (isLimit
      ? placeLimit(side, stock.symbol, qty, limit)
      : isBuy ? buy(stock.symbol, qty) : sell(stock.symbol, qty));
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setQtyText("1");
    showToast(isLimit
      ? `Limit ${isBuy ? "buy" : "sell"} placed: ${qty} ${stock.symbol} at ${formatINR(limit)}`
      : `${isBuy ? "Bought" : "Sold"} ${qty} ${stock.symbol} at ${formatINR(result.price)}`);
  };

  return (
    <form className="card trade-panel" onSubmit={submit}>
      <div className="segmented" role="tablist" aria-label="Order side">
        {["BUY", "SELL"].map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={side === s}
            className={`segment ${side === s ? `active ${s === "BUY" ? "buy" : "sell"}` : ""}`}
            onClick={() => { setSide(s); setError(""); }}
          >
            {s === "BUY" ? "Buy" : "Sell"}
          </button>
        ))}
      </div>

      <div className="order-types" role="radiogroup" aria-label="Order type">
        {Object.entries(TYPES).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={type === key}
            className={`chip ${type === key ? "active" : ""}`}
            onClick={() => chooseType(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="field-label" htmlFor="qty">Quantity (shares)</label>
      <div className="qty-input">
        <button type="button" className="icon-btn" onClick={() => changeQty(qty - 1)} aria-label="Decrease quantity">
          <Minus size={16} />
        </button>
        <input
          id="qty"
          inputMode="numeric"
          value={qtyText}
          onChange={(e) => { setError(""); setQtyText(e.target.value.replace(/[^0-9]/g, "")); }}
        />
        <button type="button" className="icon-btn" onClick={() => changeQty(qty + 1)} aria-label="Increase quantity">
          <Plus size={16} />
        </button>
      </div>

      {isLimit && (
        <>
          <label className="field-label" htmlFor="limit">Limit price (₹)</label>
          <input
            id="limit"
            className="input limit-input"
            inputMode="decimal"
            value={limitText}
            onChange={(e) => { setError(""); setLimitText(e.target.value.replace(/[^0-9.]/g, "")); }}
          />
          <p className="field-hint">
            {isBuy
              ? "Fills when the price falls to this level or lower. The amount is set aside from your balance until then."
              : "Fills when the price rises to this level or higher."}
          </p>
        </>
      )}

      <dl className="trade-rows">
        <div><dt>Market price</dt><dd>{formatINR(price)}</dd></div>
        <div><dt>Order type</dt><dd>{TYPES[type]}</dd></div>
        <div className="total"><dt>{isLimit ? "Amount at limit" : "Approx. amount"}</dt><dd>{formatINR(amount)}</dd></div>
      </dl>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className={`btn btn-block ${isBuy ? "btn-buy" : "btn-sell"}`} disabled={busy}>
        {isLimit ? "Place limit " : ""}{isBuy ? "buy" : "sell"} · {stock.symbol}
      </button>

      <p className="trade-footnote">
        {isBuy
          ? <>Available: <strong>{formatINR(cash)}</strong> · up to {maxBuy} shares</>
          : <>You can sell <strong>{canSell}</strong> {canSell === 1 ? "share" : "shares"}</>}
      </p>
    </form>
  );
}
