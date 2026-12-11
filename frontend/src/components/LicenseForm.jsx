import { useState } from "react";

const blankForm = {
  software: "",
  vendor: "",
  licenseKey: "",
  purchaseDate: "",
  expiryDate: "",
  cost: "",
  billingCycle: "Annual",
  autoRenew: false,
  totalSeats: 1,
  usedSeats: 1,
  assignedTo: "",
  status: "Active",
  notes: "",
};

export default function LicenseForm({ initial, currency = "INR", onSave, onCancel, busy }) {
  const [form, setForm] = useState(
    initial
      ? {
          ...blankForm,
          ...initial,
          status: initial.status === "Pending" ? "Pending" : "Active",
        }
      : blankForm
  );
  const [error, setError] = useState("");

  function change(e) {
    const { name, type, value, checked } = e.target;
    setForm({ ...form, [name]: type === "checkbox" ? checked : value });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (form.expiryDate < form.purchaseDate) {
      setError("Expiry date cannot be earlier than purchase date.");
      return;
    }
    const totalSeats = Number(form.totalSeats || 1);
    const usedSeats = Number(form.usedSeats ?? 0);
    if (totalSeats < 1 || usedSeats < 0 || usedSeats > totalSeats) {
      setError("Used seats must be between 0 and total seats.");
      return;
    }
    try {
      await onSave({
        ...form,
        cost: Number(form.cost),
        totalSeats,
        usedSeats,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="panel form-panel">
      <div className="section-heading">
        <div>
          <h3>{initial ? "Edit License" : "Add New License"}</h3>
          <p>Enter the software license, seat allocation, and billing details.</p>
        </div>
      </div>
      <form className="license-form" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Software Name
            <input
              name="software"
              value={form.software}
              onChange={change}
              placeholder="e.g. Microsoft 365"
              required
            />
          </label>
          <label>
            Vendor
            <input
              name="vendor"
              value={form.vendor}
              onChange={change}
              placeholder="e.g. Microsoft"
              required
            />
          </label>
          <label className="full-field">
            License Key
            <input
              name="licenseKey"
              value={form.licenseKey}
              onChange={change}
              placeholder="Enter license key"
              required
            />
          </label>
          <label>
            Purchase Date
            <input
              type="date"
              name="purchaseDate"
              value={form.purchaseDate?.slice(0, 10) || ""}
              onChange={change}
              required
            />
          </label>
          <label>
            Expiry Date
            <input
              type="date"
              name="expiryDate"
              value={form.expiryDate?.slice(0, 10) || ""}
              onChange={change}
              required
            />
          </label>
          <label>
            License Cost ({currency})
            <input
              type="number"
              name="cost"
              min="0"
              step="0.01"
              value={form.cost}
              onChange={change}
              placeholder="0"
              required
            />
          </label>
          <label>
            Billing Cycle
            <select name="billingCycle" value={form.billingCycle} onChange={change}>
              <option value="Annual">Annual</option>
              <option value="Monthly">Monthly</option>
              <option value="One-Time">One-Time</option>
            </select>
          </label>
          <label>
            Total Seats
            <input
              type="number"
              name="totalSeats"
              min="1"
              step="1"
              value={form.totalSeats}
              onChange={change}
              required
            />
          </label>
          <label>
            Used Seats
            <input
              type="number"
              name="usedSeats"
              min="0"
              step="1"
              value={form.usedSeats}
              onChange={change}
              required
            />
          </label>
          <label>
            Assigned To (Team / Person)
            <input
              name="assignedTo"
              value={form.assignedTo || ""}
              onChange={change}
              placeholder="e.g. Design Team or Ananya"
            />
          </label>
          <label>
            Status
            <select name="status" value={form.status} onChange={change}>
              <option value="Active">Auto (from expiry date)</option>
              <option value="Pending">Pending</option>
            </select>
          </label>
          <label className="checkbox-field full-field">
            <input
              type="checkbox"
              name="autoRenew"
              checked={Boolean(form.autoRenew)}
              onChange={change}
            />
            <span>Auto-renew enabled for this license</span>
          </label>
          <label className="full-field">
            Notes
            <textarea
              name="notes"
              value={form.notes || ""}
              onChange={change}
              rows="3"
              placeholder="Optional notes"
            />
          </label>
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            {busy ? "Saving..." : initial ? "Update License" : "Save License"}
          </button>
        </div>
      </form>
    </section>
  );
}
