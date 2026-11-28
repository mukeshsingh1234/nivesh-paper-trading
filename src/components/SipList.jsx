import { Link } from "react-router-dom";
import { Pause, Play, Trash2 } from "lucide-react";
import { FUNDS } from "../data/stocks";
import { usePortfolio } from "../context/PortfolioContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { formatDateKey, ordinal } from "../lib/sip";

/** Monthly SIPs with pause / resume / cancel. Pass `fundId` to show one fund's SIPs only. */
export default function SipList({ fundId }) {
  const { sips, pauseSip, resumeSip, cancelSip } = usePortfolio();
  const showToast = useToast();
  const list = fundId ? sips.filter((s) => s.fundId === fundId) : sips;

  if (list.length === 0) return null;

  const cancel = async (sip, name) => {
    if (!window.confirm(`Cancel the ${formatINR(sip.amount)} monthly SIP in ${name}? Units you already hold stay in your portfolio.`)) return;
    if ((await cancelSip(sip.id)).ok) showToast("SIP cancelled");
  };

  const toggle = async (sip) => {
    const active = sip.status === "ACTIVE";
    if ((await (active ? pauseSip(sip.id) : resumeSip(sip.id))).ok) showToast(active ? "SIP paused" : "SIP resumed");
  };

  return (
    <ul className="pending-list">
      {list.map((sip) => {
        const fund = FUNDS.find((f) => f.id === sip.fundId);
        const name = fund?.name ?? sip.fundId;
        const active = sip.status === "ACTIVE";
        return (
          <li key={sip.id} className="pending-row">
            <span className={`status-tag ${active ? "active" : "paused"}`}>{active ? "Active" : "Paused"}</span>
            <span className="pending-main">
              <strong>
                {formatINR(sip.amount)} / month
                {!fundId && <> · <Link to={`/mutual-funds/${sip.fundId}`}>{name}</Link></>}
              </strong>
              <small>
                {ordinal(sip.day)} of each month · {active ? `next ${formatDateKey(sip.nextDate)}` : "paused"}
                {" · "}{sip.paid} paid{sip.skipped ? `, ${sip.skipped} skipped` : ""}
              </small>
            </span>
            {active ? (
              <button type="button" className="icon-btn small" onClick={() => toggle(sip)} aria-label={`Pause SIP in ${name}`} title="Pause">
                <Pause size={15} />
              </button>
            ) : (
              <button type="button" className="icon-btn small" onClick={() => toggle(sip)} aria-label={`Resume SIP in ${name}`} title="Resume">
                <Play size={15} />
              </button>
            )}
            <button type="button" className="icon-btn small" onClick={() => cancel(sip, name)} aria-label={`Cancel SIP in ${name}`} title="Cancel SIP">
              <Trash2 size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
