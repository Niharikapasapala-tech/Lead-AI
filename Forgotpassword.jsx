import { useEffect, useState } from "react";
import { useSignIn } from "@clerk/react";
import { Link, useNavigate } from "react-router-dom";
import "./ForgotPassword.css";

const RESEND_SECONDS = 30;

export default function ForgotPassword() {
  const { signIn, fetchStatus } = useSignIn();
  const navigate = useNavigate();
  const loading = fetchStatus === "fetching";

  // email -> code -> password -> success
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [nextUrl, setNextUrl] = useState("/app");

  // countdown for the resend button
  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // live password checks (match these with your Clerk dashboard password settings)
  const rules = [
    { text: "At least 8 characters", ok: password.length >= 8 },
    { text: "One uppercase letter", ok: /[A-Z]/.test(password) },
    { text: "One lowercase letter", ok: /[a-z]/.test(password) },
    { text: "One number", ok: /[0-9]/.test(password) },
  ];
  const allRulesPassed = rules.every((rule) => rule.ok);
  const passwordsMatch = password !== "" && password === confirmPassword;

  const getErrorMessage = (err) => {
    return err?.longMessage || err?.message || "Something went wrong. Please try again.";
  };

  // Screen 1: Clerk sends the code to the email
  const handleSendCode = async (e) => {
    e.preventDefault();
    setError("");

    const createResult = await signIn.create({ identifier: email });
    if (createResult?.error) {
      setError(getErrorMessage(createResult.error));
      return;
    }

    const sendResult = await signIn.resetPasswordEmailCode.sendCode();
    if (sendResult?.error) {
      setError(getErrorMessage(sendResult.error));
      return;
    }

    setStep("code");
    setSecondsLeft(RESEND_SECONDS);
  };

  // Screen 2: check the code the user typed
  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    const verifyResult = await signIn.resetPasswordEmailCode.verifyCode({ code });
    if (verifyResult?.error) {
      setError(getErrorMessage(verifyResult.error));
      return;
    }

    setStep("password");
  };

  // Screen 3: save the new password and sign the user in
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!allRulesPassed || !passwordsMatch) return;
    setError("");

    const submitResult = await signIn.resetPasswordEmailCode.submitPassword({
      password,
    });
    if (submitResult?.error) {
      setError(getErrorMessage(submitResult.error));
      return;
    }

    if (signIn.status === "complete") {
      const result = await signIn.finalize({
        navigate: async ({ decorateUrl }) => {
          // keep the url for the dashboard button, then show the success screen
          setNextUrl(decorateUrl("/app"));
          setStep("success");
        },
      });
      if (result?.error) {
        setError(getErrorMessage(result.error));
      }
    } else if (signIn.status === "needs_second_factor") {
      setError("Two-step verification is turned on for this account.");
    } else {
      setError("Could not finish resetting the password. Please try again.");
    }
  };

  const handleResendCode = async () => {
    if (secondsLeft > 0) return;
    setError("");
    setInfo("");

    const sendResult = await signIn.resetPasswordEmailCode.sendCode();
    if (sendResult?.error) {
      setError(getErrorMessage(sendResult.error));
      return;
    }

    setSecondsLeft(RESEND_SECONDS);
    setInfo("A new code has been sent to your email.");
  };

  const goToDashboard = () => {
    if (nextUrl.startsWith("http")) {
      window.location.href = nextUrl;
    } else {
      navigate(nextUrl);
    }
  };

  return (
    <div className="forgot-page">
      <div className="forgot-card">
        {step === "email" && (
          <form onSubmit={handleSendCode}>
            <h2 className="forgot-title">Forgot your password?</h2>
            <p className="forgot-subtitle">
              Enter your email and we will send you a code to reset it.
            </p>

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

            {error && <p className="forgot-error">{error}</p>}

            <button type="submit" className="forgot-button" disabled={loading}>
              {loading ? "Sending..." : "Send code"}
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={handleVerifyCode}>
            <h2 className="forgot-title">Check your email</h2>
            <p className="forgot-subtitle">
              We sent a 6 digit code to <strong>{email}</strong>. Enter it below.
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
            {info && <p className="forgot-info">{info}</p>}

            <button
              type="submit"
              className="forgot-button"
              disabled={loading || code.length !== 6}
            >
              {loading ? "Verifying..." : "Verify code"}
            </button>

            <p className="forgot-resend">
              Did not get the code?{" "}
              <button
                type="button"
                className="forgot-link-button"
                onClick={handleResendCode}
                disabled={secondsLeft > 0}
              >
                {secondsLeft > 0 ? `Send again in ${secondsLeft}s` : "Send again"}
              </button>
            </p>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handleResetPassword}>
            <h2 className="forgot-title">Set a new password</h2>
            <p className="forgot-subtitle">
              Your code is correct. Now choose a new password.
            </p>

            <label className="forgot-label" htmlFor="password">
              New password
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

            <ul className="forgot-rules">
              {rules.map((rule) => (
                <li key={rule.text} className={rule.ok ? "rule-ok" : "rule-pending"}>
                  {rule.ok ? "✓" : "•"} {rule.text}
                </li>
              ))}
            </ul>

            <label className="forgot-label" htmlFor="confirmPassword">
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              className="forgot-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            {confirmPassword !== "" && (
              <p className={passwordsMatch ? "forgot-match" : "forgot-error"}>
                {passwordsMatch ? "Passwords match" : "Passwords do not match yet"}
              </p>
            )}

            {error && <p className="forgot-error">{error}</p>}

            <button
              type="submit"
              className="forgot-button"
              disabled={loading || !allRulesPassed || !passwordsMatch}
            >
              {loading ? "Saving..." : "Change password"}
            </button>
          </form>
        )}

        {step === "success" && (
          <div className="forgot-success">
            <div className="forgot-success-icon">✓</div>
            <h2 className="forgot-title">Password changed</h2>
            <p className="forgot-subtitle">
              Your password has been changed successfully.
            </p>
            <button className="forgot-button" onClick={goToDashboard}>
              Continue to dashboard
            </button>
          </div>
        )}

        {step !== "success" && (
          <p className="forgot-back">
            <Link to="/login">Back to sign in</Link>
          </p>
        )}
      </div>
    </div>
  );
}