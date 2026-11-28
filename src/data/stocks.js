// SAMPLE DATA for paper trading. Prices are made up and then moved by a simulator.
// They are not live market prices.

export const STOCKS = [
  { symbol: "RELIANCE", name: "Reliance Industries", sector: "Energy", price: 1452.8, color: "#2458a6" },
  { symbol: "TCS", name: "Tata Consultancy Services", sector: "IT", price: 3245.6, color: "#4b70a9" },
  { symbol: "HDFCBANK", name: "HDFC Bank", sector: "Banking", price: 1685.4, color: "#2867bd" },
  { symbol: "INFY", name: "Infosys", sector: "IT", price: 1520.25, color: "#1475ad" },
  { symbol: "ICICIBANK", name: "ICICI Bank", sector: "Banking", price: 1295.7, color: "#c34c39" },
  { symbol: "SBIN", name: "State Bank of India", sector: "Banking", price: 842.15, color: "#2a7de1" },
  { symbol: "BHARTIARTL", name: "Bharti Airtel", sector: "Telecom", price: 1680.5, color: "#d6302f" },
  { symbol: "ITC", name: "ITC Limited", sector: "FMCG", price: 435.6, color: "#1f4e8c" },
  { symbol: "WIPRO", name: "Wipro", sector: "IT", price: 520.25, color: "#6a3fa0" },
  { symbol: "LT", name: "Larsen & Toubro", sector: "Infrastructure", price: 3610.4, color: "#f2a900" },
  { symbol: "ASIANPAINT", name: "Asian Paints", sector: "Consumer", price: 2385.9, color: "#e2502c" },
  { symbol: "MARUTI", name: "Maruti Suzuki", sector: "Auto", price: 12450.0, color: "#21409a" },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical", sector: "Pharma", price: 1748.3, color: "#f08c00" },
  { symbol: "TATAMOTORS", name: "Tata Motors", sector: "Auto", price: 712.85, color: "#3c5a99" },
];

export const SECTORS = ["All", ...new Set(STOCKS.map((s) => s.sector))];

export const INDICES = [
  { symbol: "NIFTY50", name: "NIFTY 50", price: 26205.3 },
  { symbol: "SENSEX", name: "SENSEX", price: 85231.45 },
  { symbol: "BANKNIFTY", name: "BANK NIFTY", price: 58420.8 },
];

export const FUNDS = [
  { id: "ppfas-flexi", name: "Parag Parikh Flexi Cap Fund", category: "Flexi Cap", nav: 82.45, return1y: 18.5, return3y: 21.2, risk: "Very High", minSip: 1000 },
  { id: "sbi-small", name: "SBI Small Cap Fund", category: "Small Cap", nav: 156.2, return1y: 22.8, return3y: 24.6, risk: "Very High", minSip: 500 },
  { id: "hdfc-mid", name: "HDFC Mid Cap Fund", category: "Mid Cap", nav: 198.75, return1y: 16.2, return3y: 25.1, risk: "Very High", minSip: 100 },
  { id: "icici-bluechip", name: "ICICI Prudential Bluechip Fund", category: "Large Cap", nav: 95.6, return1y: 14.7, return3y: 17.9, risk: "High", minSip: 100 },
  { id: "uti-nifty", name: "UTI Nifty 50 Index Fund", category: "Index", nav: 168.3, return1y: 12.9, return3y: 14.8, risk: "Very High", minSip: 500 },
  { id: "mirae-elss", name: "Mirae Asset ELSS Tax Saver Fund", category: "ELSS", nav: 48.9, return1y: 15.6, return3y: 18.4, risk: "Very High", minSip: 500 },
  { id: "axis-liquid", name: "Axis Liquid Fund", category: "Debt", nav: 2840.15, return1y: 7.1, return3y: 6.6, risk: "Low to Moderate", minSip: 500 },
  { id: "hdfc-balanced", name: "HDFC Balanced Advantage Fund", category: "Hybrid", nav: 512.4, return1y: 13.2, return3y: 19.7, risk: "Very High", minSip: 100 },
];

export const FUND_CATEGORIES = ["All", ...new Set(FUNDS.map((f) => f.category))];

export const NEWS = [
  { category: "Market update", title: "Indian markets watch global economic trends", description: "Follow the developments that move the Indian stock market." },
  { category: "Banking", title: "Banking stocks stay in investor focus", description: "An overview of how the banking sector has performed recently." },
  { category: "Economy", title: "Investors track inflation and interest rates", description: "Economic data can shift market sentiment quickly." },
];
