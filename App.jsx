import { Navigate, Route, Routes } from "react-router-dom";
import { useClerk, useUser } from "@clerk/react";
import SignInPage from "./pages/Loginpage";
import ForgotPassword from "./pages/Forgotpassword";
import "./pages/Forgotpassword.css";
// page shown after login, so you can see that sign in worked
function Dashboard() {
  const { signOut } = useClerk();
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Navigate to="/login" replace />;

  const handleSignOut = async () => {
    await signOut({ redirectUrl: "/login" });
  };

  return (
    <div className="forgot-page">
      <div className="forgot-card" style={{ textAlign: "center" }}>
        <h2 className="forgot-title">You are signed in</h2>
        <p className="forgot-subtitle">
          Logged in as {user.primaryEmailAddress?.emailAddress}
        </p>
        <button className="forgot-button" onClick={handleSignOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<SignInPage />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/app" element={<Dashboard />} />
    </Routes>
  );
}