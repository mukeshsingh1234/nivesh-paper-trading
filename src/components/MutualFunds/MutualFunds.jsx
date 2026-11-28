
import "./MutualFunds.css";

const funds = [
  {
    name: "Parag Parikh Flexi Cap Fund",
    category: "Flexi Cap",
    nav: "₹82.45",
    returns: "+18.5%",
    risk: "Very High",
  },
  {
    name: "SBI Small Cap Fund",
    category: "Small Cap",
    nav: "₹156.20",
    returns: "+22.8%",
    risk: "Very High",
  },
  {
    name: "HDFC Mid Cap Fund",
    category: "Mid Cap",
    nav: "₹198.75",
    returns: "+16.2%",
    risk: "High",
  },
  {
    name: "ICICI Prudential Bluechip Fund",
    category: "Large Cap",
    nav: "₹95.60",
    returns: "+14.7%",
    risk: "High",
  },
];

function MutualFunds() {
  return (
    <section className="mutual-funds-section">
      <div className="mutual-funds-heading">
        <div>
          <h2>Popular Mutual Funds</h2>
          <p>Explore funds for your investment goals</p>
        </div>
        <button className="view-all-btn">View All</button>
      </div>

      <div className="funds-grid">
        {funds.map((fund, index) => (
          <div className="fund-card" key={index}>
            <div className="fund-card-top">
              <div className="fund-icon">₹</div>
              <span className="fund-category">{fund.category}</span>
            </div>

            <h3>{fund.name}</h3>

            <div className="fund-details">
              <div>
                <span>NAV</span>
                <strong>{fund.nav}</strong>
              </div>
              <div>
                <span>Returns</span>
                <strong className="fund-returns">{fund.returns}</strong>
              </div>
            </div>

            <div className="fund-risk">
              Risk: <strong>{fund.risk}</strong>
            </div>

            <button className="invest-btn">View Fund</button>
          </div>
        ))}
      </div>

      <p className="funds-disclaimer">
        Sample demonstration data only. Not live NAV or investment advice.
      </p>
    </section>
  );
}

export default MutualFunds;
