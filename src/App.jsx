import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import { EmptyState, Splash } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import { MarketProvider } from "./context/MarketContext";
import { PortfolioProvider } from "./context/PortfolioContext";
import Home from "./pages/Home";
import Stocks from "./pages/Stocks";
import StockDetail from "./pages/StockDetail";
import MutualFunds from "./pages/MutualFunds";
import FundDetail from "./pages/FundDetail";
import Watchlist from "./pages/Watchlist";
import Portfolio from "./pages/Portfolio";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import Register from "./pages/Register";

function NotFound() {
  return (
    <EmptyState title="Page not found">
      <Link to="/" className="text-link">Go to Explore</Link>
    </EmptyState>
  );
}

/** Signed-in area: live market plus this user's account; signed-out visitors go to the login page. */
function SignedIn() {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Splash title="Loading…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return (
    <MarketProvider key={user.id}>
      <PortfolioProvider>
        <Layout />
      </PortfolioProvider>
    </MarketProvider>
  );
}

/** Login and register pages; already signed-in users go straight to the app. */
function SignedOut({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Splash title="Loading…" />;
  if (user) return <Navigate to={location.state?.from?.pathname ?? "/"} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<SignedOut><Login /></SignedOut>} />
      <Route path="register" element={<SignedOut><Register /></SignedOut>} />
      <Route element={<SignedIn />}>
        <Route index element={<Home />} />
        <Route path="stocks" element={<Stocks />} />
        <Route path="stocks/:symbol" element={<StockDetail />} />
        <Route path="mutual-funds" element={<MutualFunds />} />
        <Route path="mutual-funds/:id" element={<FundDetail />} />
        <Route path="watchlist" element={<Watchlist />} />
        <Route path="portfolio" element={<Portfolio />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
