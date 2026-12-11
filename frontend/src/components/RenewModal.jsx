import { useState } from "react";
import { dateText, money, suggestedRenewDate } from "../utils/format";

export default function RenewModal({ license, currency, busy, onRenew, onClose }) {
  const [newExpiryDate, setNewExpiryDate] = useState(() =>
    suggestedRenewDate(license.expiryDate, license.billingCycle)
  );
  const [cost, setCost] = useState(() => String(license.cost ?? 0));
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!newExpiryDate) {
      setError("Please select a new expiry date.");
      return;
    }
    try {
      await onRenew(license._id, { newExpiryDate, cost: Number(cost) });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="section-heading">
          <div>
            <h3>Renew License</h3>
            <p>
              {license.software} ({license.vendor}) • Current expiry: {dateText(license.expiryDate)}
            </p>
          </div>
          <button type="button" className="small-button" onClick={onClose}>
            ✕
          </button>
        </div>

        <form className="license-form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              New Expiry Date
              <input
                type="date"
                value={newExpiryDate}
                onChange={(e) => setNewExpiryDate(e.target.value)}
                required
              />
            </label>
            <label>
              Renewal Cost ({currency})
              <input
                type="number"
                min="0"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                required
              />
            </label>
          </div>

          {license.renewalHistory?.length > 0 && (
            <div className="history-box">
              <strong>Past Renewals</strong>
              <ul>
                {license.renewalHistory.slice(-3).reverse().map((entry, idx) => (
                  <li key={idx}>
                    {dateText(entry.renewedOn)}: extended to {dateText(entry.newExpiry)} (
                    {money(entry.cost, currency)})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && <p className="form-error">{error}</p>}

          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={busy}>
              {busy ? "Renewing..." : "Confirm Renewal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
