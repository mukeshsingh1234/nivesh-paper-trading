const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const plain = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,24,500.50 */
export const formatINR = (value) => inr.format(value);

/** ₹1,24,501 */
export const formatINRWhole = (value) => inrWhole.format(value);

/** 26,205.30 (no currency sign, for index values) */
export const formatNumber = (value) => plain.format(value);

/** +₹50.10 or −₹12.00 */
export const formatSignedINR = (value) =>
  `${value >= 0 ? "+" : "−"}${inr.format(Math.abs(value))}`;

/** +4.20% or −1.05% */
export const formatPct = (value) =>
  `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}%`;

export const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** CSS class for a fund's risk label: low (green), high (amber), very high (red). */
export const riskClass = (risk) =>
  risk.startsWith("Low") ? "risk-low" : risk === "High" ? "risk-mid" : "risk-high";
