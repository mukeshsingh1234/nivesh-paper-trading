import { Link } from "react-router-dom";
import { Briefcase, CalendarClock, ChartPie, Clock, Download, Plus, ReceiptText, RotateCcw } from "lucide-react";
import { FUNDS, STOCKS } from "../data/stocks";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import usePortfolioSummary from "../hooks/usePortfolioSummary";
import AllocationBar from "../components/AllocationBar";
import { groupForSector } from "../lib/allocation";
import PendingOrders from "../components/PendingOrders";
import SipList from "../components/SipList";
import { downloadText, toCsv } from "../lib/csv";
import { todayKey } from "../lib/sip";
import { Change, EmptyState, SectionHeader, StockLogo } from "../components/ui";
import { formatINR, formatINRWhole, formatTime } from "../lib/format";
import { STARTING_CASH } from "../config";

const isFundOrder = (o) => o.kind === "FUND" || o.kind === "SIP";

const orderName = (o) =>
  isFundOrder(o)
    ? FUNDS.find((f) => f.id === o.symbol)?.name ?? o.symbol
    : STOCKS.find((s) => s.symbol === o.symbol)?.name ?? o.symbol;

const orderLink = (o) => (isFundOrder(o) ? `/mutual-funds/${o.symbol}` : `/stocks/${o.symbol}`);

const orderQty = (o) => (isFundOrder(o) ? `${o.qty.toFixed(3)} units` : o.qty);

const KIND_LABEL = { MARKET: "Market", LIMIT: "Limit", FUND: "Fund", SIP: "SIP" };

const exportOrders = (orders) => {
  const rows = [
    ["Time", "Side", "Type", "Symbol / fund", "Name", "Quantity", "Price (INR)", "Amount (INR)"],
    ...orders.map((o) => [
      new Date(o.time).toLocaleString("en-IN"),
      o.side,
      KIND_LABEL[o.kind ?? "MARKET"],
      o.symbol,
      orderName(o),
      isFundOrder(o) ? o.qty.toFixed(3) : o.qty,
      o.price.toFixed(2),
      o.total.toFixed(2),
    ]),
  ];
  downloadText(`nivesh-orders-${todayKey()}.csv`, toCsv(rows));
};

export default function Portfolio() {
  const summary = usePortfolioSummary();
  const { orders, pending, sips, addFunds, resetAccount } = usePortfolio();
  const monthlySip = sips.filter((s) => s.status === "ACTIVE").reduce((sum, s) => sum + s.amount, 0);
  const showToast = useToast();

  const add = async (amount) => {
    if ((await addFunds(amount)).ok) showToast(`Added ${formatINRWhole(amount)} virtual money`);
  };

  const reset = async () => {
    if (window.confirm(`Reset your paper account? Holdings, open orders and history will be cleared and your balance set back to ${formatINRWhole(STARTING_CASH)}.`)) {
      if ((await resetAccount()).ok) showToast("Paper account reset");
    }
  };

  const allocation = { funds: 0, cash: summary.cash + summary.reserved };
  for (const r of summary.rows) {
    const key = groupForSector(r.stock.sector);
    allocation[key] = (allocation[key] ?? 0) + r.current;
  }
  for (const r of summary.fundRows) allocation.funds += r.current;
  const netWorth = summary.current + summary.cash + summary.reserved;

  return (
    <div className="stack-xl">
      <div className="page-title">
        <div>
          <h1>Portfolio</h1>
          <p>Your paper-trading holdings, valued at simulated live prices.</p>
        </div>
      </div>

      <section className="summary-grid">
        <div className="card summary-card primary">
          <span className="muted-label">Current value</span>
          <strong className="big-value">{formatINR(summary.current)}</strong>
          {summary.hasInvestments && <Change amount={summary.pnl} pct={summary.pnlPct} />}
        </div>
        <div className="card summary-card">
          <span className="muted-label">Invested</span>
          <strong className="num">{formatINR(summary.invested)}</strong>
        </div>
        <div className="card summary-card">
          <span className="muted-label">Today's P&amp;L</span>
          {summary.hasInvestments
            ? <Change amount={summary.dayPnl} pct={summary.dayPnlPct} className="strong" />
            : <strong className="num">{formatINR(0)}</strong>}
        </div>
        <div className="card summary-card wallet">
          <span className="muted-label">Virtual balance</span>
          <strong className="num">{formatINR(summary.cash)}</strong>
          {summary.reserved > 0 && (
            <span className="muted small">+ {formatINR(summary.reserved)} held for open buy orders</span>
          )}
          <div className="wallet-actions">
            <button className="btn btn-soft btn-sm" onClick={() => add(10000)}><Plus size={14} />₹10,000</button>
            <button className="btn btn-soft btn-sm" onClick={() => add(50000)}><Plus size={14} />₹50,000</button>
            <button className="icon-btn" onClick={reset} aria-label="Reset paper account" title="Reset paper account"><RotateCcw size={16} /></button>
          </div>
        </div>
      </section>

      <section className="card">
        <SectionHeader title="Allocation" subtitle={`Net worth ${formatINR(netWorth)}, cash included`} />
        {summary.hasInvestments
          ? <AllocationBar values={allocation} />
          : <EmptyState icon={ChartPie} title="All cash for now">Buy a stock or invest in a fund to see how your money is spread.</EmptyState>}
      </section>

      <section>
        <SectionHeader title="Stocks" subtitle={summary.rows.length ? `${summary.rows.length} holdings` : undefined} />
        <div className="card table-card">
          {summary.rows.length === 0 ? (
            <EmptyState icon={Briefcase} title="No stocks yet">
              <Link to="/stocks" className="text-link">Explore stocks</Link> and place your first paper trade.
            </EmptyState>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th className="right">Shares</th>
                  <th className="right hide-sm">Avg. price</th>
                  <th className="right hide-sm">Price</th>
                  <th className="right">Value</th>
                  <th className="right">Returns</th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((r) => (
                  <tr key={r.stock.symbol}>
                    <td>
                      <Link to={`/stocks/${r.stock.symbol}`} className="company-cell">
                        <StockLogo stock={r.stock} size={34} />
                        <span><strong>{r.stock.name}</strong><small>{r.stock.symbol}</small></span>
                      </Link>
                    </td>
                    <td className="right num">{r.qty}</td>
                    <td className="right num hide-sm">{formatINR(r.avgPrice)}</td>
                    <td className="right num hide-sm">{formatINR(r.quote.price)}</td>
                    <td className="right num strong">{formatINR(r.current)}</td>
                    <td className="right"><Change amount={r.pnl} pct={r.pnlPct} className="stacked" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section>
        <SectionHeader title="Mutual funds" subtitle={summary.fundRows.length ? `${summary.fundRows.length} funds` : undefined} />
        <div className="card table-card">
          {summary.fundRows.length === 0 ? (
            <EmptyState icon={ChartPie} title="No funds yet">
              <Link to="/mutual-funds" className="text-link">Browse mutual funds</Link> to make a one-time investment.
            </EmptyState>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fund</th>
                  <th className="right">Units</th>
                  <th className="right hide-sm">Avg. NAV</th>
                  <th className="right hide-sm">NAV</th>
                  <th className="right">Value</th>
                  <th className="right">Returns</th>
                </tr>
              </thead>
              <tbody>
                {summary.fundRows.map((r) => (
                  <tr key={r.fund.id}>
                    <td>
                      <Link to={`/mutual-funds/${r.fund.id}`} className="company-cell">
                        <span className="fund-icon small" aria-hidden="true">₹</span>
                        <span><strong>{r.fund.name}</strong><small>{r.fund.category}</small></span>
                      </Link>
                    </td>
                    <td className="right num">{r.units.toFixed(3)}</td>
                    <td className="right num hide-sm">{formatINR(r.avgNav)}</td>
                    <td className="right num hide-sm">{formatINR(r.quote.price)}</td>
                    <td className="right num strong">{formatINR(r.current)}</td>
                    <td className="right"><Change amount={r.pnl} pct={r.pnlPct} className="stacked" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section>
        <SectionHeader
          title="SIPs"
          subtitle={sips.length ? `${formatINR(monthlySip)} a month across ${sips.filter((s) => s.status === "ACTIVE").length} active SIPs` : undefined}
        />
        <div className="card">
          {sips.length === 0
            ? <EmptyState icon={CalendarClock} title="No SIPs yet">Open a <Link to="/mutual-funds" className="text-link">mutual fund</Link> and choose Monthly SIP to invest automatically each month.</EmptyState>
            : <SipList />}
        </div>
      </section>

      <section>
        <SectionHeader title="Open orders" subtitle={pending.length ? `${pending.length} limit orders waiting` : undefined} />
        <div className="card">
          {pending.length === 0
            ? <EmptyState icon={Clock} title="No open orders">Limit orders you place on a stock's page wait here until they fill.</EmptyState>
            : <PendingOrders />}
        </div>
      </section>

      <section>
        <SectionHeader
          title="Order history"
          subtitle={orders.length ? `${orders.length} orders, newest first${orders.length > 50 ? " · showing 50, the export has all" : ""}` : undefined}
          action={orders.length > 0 && (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => exportOrders(orders)}>
              <Download size={14} />Export CSV
            </button>
          )}
        />
        <div className="card table-card">
          {orders.length === 0 ? (
            <EmptyState icon={ReceiptText} title="No orders yet">Your buy and sell orders will appear here.</EmptyState>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Name</th>
                  <th className="right">Qty</th>
                  <th className="right hide-sm">Price</th>
                  <th className="right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 50).map((o) => (
                  <tr key={o.id}>
                    <td className="muted nowrap">{formatTime(o.time)}</td>
                    <td className="nowrap">
                      <span className={`side-tag ${o.side === "BUY" ? "buy" : "sell"}`}>{o.side}</span>
                      <span className="order-kind">{KIND_LABEL[o.kind ?? "MARKET"]}</span>
                    </td>
                    <td><Link to={orderLink(o)} className="strong">{orderName(o)}</Link></td>
                    <td className="right num">{orderQty(o)}</td>
                    <td className="right num hide-sm">{formatINR(o.price)}</td>
                    <td className="right num strong">{formatINR(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
