import { useState } from "react";
import { useSignIn } from "@clerk/react";
import { Link, useNavigate } from "react-router-dom";
import "./ForgotPassword.css";

export default function SignInPage() {
  const { signIn, fetchStatus } = useSignIn();
  const navigate = useNavigate();
  const loading = fetchStatus === "fetching";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState("");

  const getErrorMessage = (err) => {
    return err?.longMessage || err?.message || "Something went wrong. Please try again.";
  };

  // sign the user in and open the dashboard
  const goToDashboard = async () => {
    const result = await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) {
          console.log("Session task pending:", session.currentTask);
          return;
        }

        const url = decorateUrl("/app");
        if (url.startsWith("http")) {
          window.location.href = url;
        } else {
          navigate(url);
        }
      },
    });

    if (result?.error) {
      setError(getErrorMessage(result.error));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const passwordResult = await signIn.password({
      emailAddress: email,
      password,
    });
    if (passwordResult?.error) {
      setError(getErrorMessage(passwordResult.error));
      return;
    }

    if (signIn.status === "complete") {
      await goToDashboard();
    } else if (signIn.status === "needs_client_trust") {
      // new device: Clerk sends a code to the email
      await signIn.mfa.sendEmailCode();
      setNeedsCode(true);
    } else if (signIn.status === "needs_second_factor") {
      setError("Two-step verification is turned on for this account.");
    } else {
      setError("Could not sign in. Please try again.");
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError("");

    const verifyResult = await signIn.mfa.verifyEmailCode({ code });
    if (verifyResult?.error) {
      setError(getErrorMessage(verifyResult.error));
      return;
    }

    if (signIn.status === "complete") {
      await goToDashboard();
    } else {
      setError("Could not verify the code. Please try again.");
    }
  };

  const handleStartOver = async () => {
    await signIn.reset();
    setNeedsCode(false);
    setCode("");
    setPassword("");
    setError("");
  };

  return (
    <div className="forgot-page">
      <div className="forgot-card">
        {!needsCode ? (
          <form onSubmit={handleSubmit}>
            <h2 className="forgot-title">Welcome Back</h2>
            <p className="forgot-subtitle">Sign in to continue to your account.</p>

            <label className="forgot-label" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              type="email"
              className="forgot-input"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label className="forgot-label" htmlFor="password">
              Password
            </label>
            <div className="forgot-password-wrap">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="forgot-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="forgot-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {error && <p className="forgot-error">{error}</p>}

            <button type="submit" className="forgot-button" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>

            <p className="signin-forgot">
              <Link to="/forgot-password">Forgot password?</Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode}>
            <h2 className="forgot-title">Verify your account</h2>
            <p className="forgot-subtitle">
              We sent a code to <strong>{email}</strong>. Enter it to continue.
            </p>

            <label className="forgot-label" htmlFor="code">
              Verification code
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              className="forgot-input forgot-code"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />

            {error && <p className="forgot-error">{error}</p>}

            <button
              type="submit"
              className="forgot-button"
              disabled={loading || code.length !== 6}
            >
              {loading ? "Verifying..." : "Verify"}
            </button>

            <p className="forgot-resend">
              <button
                type="button"
                className="forgot-link-button"
                onClick={handleStartOver}
              >
                Start over
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}