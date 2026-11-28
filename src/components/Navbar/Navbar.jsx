function Navbar() {
  return (
    <nav style={{
      height: "70px",
      background: "#ffffff",
      borderBottom: "1px solid #ddd",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "0 40px"
    }}>
      <h2 style={{ color: "#00b386" }}>
        groww.
      </h2>

      <div style={{ display: "flex", gap: "25px" }}>
        <span>Explore</span>
        <span>Stocks</span>
        <span>Mutual Funds</span>
        <span>Portfolio</span>
      </div>

      <button style={{
        background: "#00b386",
        color: "white",
        border: "none",
        padding: "10px 25px",
        borderRadius: "6px"
      }}>
        Login
      </button>
    </nav>
  );
}

export default Navbar;