// Each group owns a fixed palette slot (--series-N in app.css), so a group keeps
// its colour however the portfolio changes. Colour follows the group, never its rank.
export const GROUPS = [
  { key: "fin", label: "Financials", sectors: ["Banking"] },
  { key: "tech", label: "Technology & telecom", sectors: ["IT", "Telecom"] },
  { key: "cons", label: "Consumer & auto", sectors: ["FMCG", "Consumer", "Auto"] },
  { key: "ind", label: "Energy & industrials", sectors: ["Energy", "Infrastructure"] },
  { key: "health", label: "Healthcare", sectors: ["Pharma"] },
  { key: "funds", label: "Mutual funds", sectors: [] },
  { key: "cash", label: "Cash", sectors: [] },
];

export const groupForSector = (sector) => GROUPS.find((g) => g.sectors.includes(sector))?.key ?? "ind";
