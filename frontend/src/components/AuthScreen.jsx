import { useState } from "react";
import { apiRequest } from "../api";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [resetStep, setResetStep] = useState("request"); // "request" | "confirm"
  const [resetCode, setResetCode] = useState("");
  const [devResetHint, setDevResetHint] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function switchMode(next) {
    setMode(next);
    setError("");
    setInfo("");
    setResetStep("request");
    setResetCode("");
    setDevResetHint("");
    setNewPassword("");
  }

  async function submitAuth(event) {
    event.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const path = mode === "register" ? "/auth/register" : "/auth/login";
      const body = mode === "register" ? { name, email, password } : { email, password };
      const result = await apiRequest(path, { method: "POST", body: JSON.stringify(body) });
      localStorage.setItem("licenseloop_token", result.token);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitForgot(event) {
    event.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (resetStep === "request") {
        const result = await apiRequest("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setInfo(result.message);
        if (result.resetCode) setDevResetHint(result.resetCode);
        setResetStep("confirm");
      } else {
        const result = await apiRequest("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ email, code: resetCode, newPassword }),
        });
        switchMode("login");
        setInfo(result.message);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-left">
        <h1>License<span>Loop</span></h1>
        <div className="login-message">
          <h2>Manage Your Software Licenses Smarter.</h2>
          <p>Track licenses, monitor renewals and manage your software assets in one place.</p>
        </div>
        <div className="login-footer">© 2026 LicenseLoop. All rights reserved.</div>
      </div>

      <div className="login-right">
        <div className="login-card">
          <h2>
            {mode === "login"
              ? "Welcome Back!"
              : mode === "register"
                ? "Create your account"
                : "Reset your password"}
          </h2>
          <p className="login-subtitle">
            {mode === "login"
              ? "Sign in to your LicenseLoop account"
              : mode === "register"
                ? "Start managing your software licenses"
                : resetStep === "request"
                  ? "Enter your email to generate a reset code"
                  : "Enter the reset code and choose a new password"}
          </p>

          {info && <p className="notice">{info}</p>}
          {devResetHint && (
            <p className="dev-code-note">
              Local dev reset code: <strong>{devResetHint}</strong>
            </p>
          )}

          {mode !== "forgot" ? (
            <form onSubmit={submitAuth}>
              {mode === "register" && (
                <>
                  <label>Full Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                  />
                </>
              )}
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
              <label>Password</label>
              <div className="password-box">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                  minLength={mode === "register" ? 8 : undefined}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((s) => !s)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {mode === "login" && (
                <div className="login-options">
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => switchMode("forgot")}
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
              {error && <p className="form-error">{error}</p>}
              <button className="login-button" disabled={busy}>
                {busy ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
              </button>
            </form>
          ) : (
            <form onSubmit={submitForgot}>
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                required
                disabled={resetStep === "confirm"}
              />
              {resetStep === "confirm" && (
                <>
                  <label>Reset Code</label>
                  <input
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                    placeholder="6-character reset code"
                    required
                  />
                  <label>New Password</label>
                  <div className="password-box">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((s) => !s)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </>
              )}
              {error && <p className="form-error">{error}</p>}
              <button className="login-button" disabled={busy}>
                {busy
                  ? "Please wait..."
                  : resetStep === "request"
                    ? "Generate Reset Code"
                    : "Update Password"}
              </button>
            </form>
          )}

          <p className="signup-text">
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button type="button" className="link-button" onClick={() => switchMode("register")}>
                  Create Account
                </button>
              </>
            ) : (
              <>
                Remembered your password?{" "}
                <button type="button" className="link-button" onClick={() => switchMode("login")}>
                  Back to Sign In
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
