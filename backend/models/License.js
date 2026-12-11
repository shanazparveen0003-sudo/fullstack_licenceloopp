const mongoose = require("mongoose");

const licenseSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    software: { type: String, required: true, trim: true, maxlength: 120 },
    vendor: { type: String, required: true, trim: true, maxlength: 120 },
    licenseKey: { type: String, required: true, trim: true, maxlength: 500 },
    purchaseDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true },
    cost: { type: Number, required: true, min: 0 },
    billingCycle: {
      type: String,
      enum: ["Monthly", "Annual", "One-Time"],
      default: "Annual",
    },
    autoRenew: { type: Boolean, default: false },
    totalSeats: { type: Number, default: 1, min: 1 },
    usedSeats: { type: Number, default: 1, min: 0 },
    assignedTo: { type: String, trim: true, maxlength: 200, default: "" },
    status: {
      type: String,
      enum: ["Active", "Expiring", "Expired", "Pending"],
      default: "Active",
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    renewalHistory: [
      {
        renewedOn: { type: Date, default: Date.now },
        previousExpiry: Date,
        newExpiry: Date,
        cost: Number,
      },
    ],
  },
  { timestamps: true }
);

licenseSchema.index({ owner: 1, expiryDate: 1 });

module.exports = mongoose.model("License", licenseSchema);
