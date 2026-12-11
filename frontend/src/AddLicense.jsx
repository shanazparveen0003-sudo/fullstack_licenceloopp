
import { useState } from "react";

function AddLicense({ onAddLicense }) {
  const [formData, setFormData] = useState({
    software: "",
    vendor: "",
    licenseKey: "",
    purchaseDate: "",
    expiryDate: "",
    cost: "",
    status: "Active",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    onAddLicense(formData);

    alert("License details submitted successfully!");

    setFormData({
      software: "",
      vendor: "",
      licenseKey: "",
      purchaseDate: "",
      expiryDate: "",
      cost: "",
      status: "Active",
    });
  };

  return (
    <div className="panel">
      <h3>Add New License</h3>
      <p>Enter software license information below.</p>

      <form onSubmit={handleSubmit} className="license-form">
        <label>Software Name</label>
        <input
          name="software"
          value={formData.software}
          onChange={handleChange}
          placeholder="e.g. Microsoft 365"
          required
        />

        <label>Vendor</label>
        <input
          name="vendor"
          value={formData.vendor}
          onChange={handleChange}
          placeholder="e.g. Microsoft"
          required
        />

        <label>License Key</label>
        <input
          name="licenseKey"
          value={formData.licenseKey}
          onChange={handleChange}
          placeholder="Enter license key"
          required
        />

        <label>Purchase Date</label>
        <input
          type="date"
          name="purchaseDate"
          value={formData.purchaseDate}
          onChange={handleChange}
          required
        />

        <label>Expiry Date</label>
        <input
          type="date"
          name="expiryDate"
          value={formData.expiryDate}
          onChange={handleChange}
          required
        />

        <label>License Cost (₹)</label>
        <input
          type="number"
          name="cost"
          value={formData.cost}
          onChange={handleChange}
          placeholder="Enter cost"
          min="0"
          required
        />

        <label>Status</label>
        <select
          name="status"
          value={formData.status}
          onChange={handleChange}
        >
          <option value="Active">Active</option>
          <option value="Expiring">Expiring</option>
          <option value="Expired">Expired</option>
        </select>

        <button type="submit">Save License</button>
      </form>
    </div>
  );
}

export default AddLicense;
