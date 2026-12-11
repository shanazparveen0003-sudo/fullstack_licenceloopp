import { useState } from "react";
import { apiRequest } from "../api";

export default function SettingsPanel({ user, onUserUpdated }) {
  const [name, setName] = useState(user.name || "");
  const [currency, setCurrency] = useState(user.currency || "INR");
  const [expiryWarningDays, setExpiryWarningDays] = useState(user.expiryWarningDays || 30);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function savePreferences(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await apiRequest("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          currency,
          expiryWarningDays: Number(expiryWarningDays),
        }),
      });
      onUserUpdated(result.user);
      setNotice(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await apiRequest("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onUserUpdated(result.user);
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-stack">
      {notice && <div className="notice">{notice}</div>}
      {error && <div className="form-error">{error}</div>}

      <section className="panel">
        <h3>Profile &amp; Preferences</h3>
        <p>Customize how currency and expiry warnings appear across LicenseLoop.</p>
        <form className="license-form" onSubmit={savePreferences}>
          <div className="form-grid">
            <label>
              Full Name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Email Address
              <input value={user.email} disabled />
            </label>
            <label>
              Preferred Currency
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </label>
            <label>
              Expiring Soon Window (days)
              <input
                type="number"
                min="1"
                max="365"
                value={expiryWarningDays}
                onChange={(e) => setExpiryWarningDays(e.target.value)}
                required
              />
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h3>Change Password</h3>
        <p>Update your account password.</p>
        <form className="license-form" onSubmit={changePassword}>
          <div className="form-grid">
            <label>
              Current Password
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </label>
            <label>
              New Password
              <input
                type="password"
                minLength={8}
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" disabled={busy}>
              {busy ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
