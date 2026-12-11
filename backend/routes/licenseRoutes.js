const express = require("express");
const mongoose = require("mongoose");
const License = require("../models/License");
const User = require("../models/User");
const protect = require("../middleware/auth");
const { encryptText, decryptText } = require("../utils/crypto");
const { buildSampleLicenses } = require("../utils/sampleLicenses");

const router = express.Router();
router.use(protect);

async function getWarningDays(userId) {
  const user = await User.findById(userId).select("expiryWarningDays");
  return user?.expiryWarningDays || 30;
}

function cleanLicenseInput(body) {
  const billingCycle = ["Monthly", "Annual", "One-Time"].includes(body.billingCycle)
    ? body.billingCycle
    : "Annual";
  const totalSeats = body.totalSeats !== undefined && body.totalSeats !== "" ? Number(body.totalSeats) : 1;
  const usedSeats = body.usedSeats !== undefined && body.usedSeats !== "" ? Number(body.usedSeats) : 1;

  return {
    software: String(body.software || "").trim(),
    vendor: String(body.vendor || "").trim(),
    licenseKey: String(body.licenseKey || "").trim(),
    purchaseDate: body.purchaseDate,
    expiryDate: body.expiryDate,
    cost: Number(body.cost),
    billingCycle,
    autoRenew: Boolean(body.autoRenew),
    totalSeats,
    usedSeats,
    assignedTo: String(body.assignedTo || "").trim(),
    status: body.status === "Pending" ? "Pending" : "Active",
    notes: String(body.notes || "").trim(),
  };
}

function validateLicense(data) {
  if (!data.software || !data.vendor || !data.licenseKey || !data.purchaseDate || !data.expiryDate) {
    return "Software, vendor, license key, purchase date and expiry date are required.";
  }
  if (data.licenseKey.length > 250) {
    return "License key cannot exceed 250 characters.";
  }
  if (Number.isNaN(new Date(data.purchaseDate).getTime()) || Number.isNaN(new Date(data.expiryDate).getTime())) {
    return "Please provide valid purchase and expiry dates.";
  }
  if (new Date(data.expiryDate) < new Date(data.purchaseDate)) {
    return "Expiry date cannot be earlier than purchase date.";
  }
  if (!Number.isFinite(data.cost) || data.cost < 0) {
    return "Cost must be a valid non-negative number.";
  }
  if (!Number.isInteger(data.totalSeats) || data.totalSeats < 1) {
    return "Total seats must be a whole number of at least 1.";
  }
  if (!Number.isInteger(data.usedSeats) || data.usedSeats < 0 || data.usedSeats > data.totalSeats) {
    return "Used seats must be between 0 and total seats.";
  }
  return null;
}

function toUtcCalendarMs(value) {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function todayCalendarMs() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

function daysUntilExpiry(expiryDate) {
  return Math.round((toUtcCalendarMs(expiryDate) - todayCalendarMs()) / 86400000);
}

function currentStatus(expiryDate, chosenStatus, warningDays = 30) {
  if (chosenStatus === "Pending") return "Pending";
  const days = daysUntilExpiry(expiryDate);
  if (days < 0) return "Expired";
  if (days <= warningDays) return "Expiring";
  return "Active";
}

function formatLicense(licenseDoc, warningDays = 30) {
  const license = typeof licenseDoc.toObject === "function" ? licenseDoc.toObject() : { ...licenseDoc };
  license.status = currentStatus(license.expiryDate, license.status, warningDays);
  license.licenseKey = decryptText(license.licenseKey);
  license.billingCycle = license.billingCycle || "Annual";
  license.autoRenew = Boolean(license.autoRenew);
  license.totalSeats = license.totalSeats || 1;
  license.usedSeats = license.usedSeats ?? 1;
  license.assignedTo = license.assignedTo || "";
  license.renewalHistory = Array.isArray(license.renewalHistory) ? license.renewalHistory : [];
  return license;
}

function defaultRenewedExpiry(currentExpiry, billingCycle) {
  const baseMs = Math.max(toUtcCalendarMs(currentExpiry), todayCalendarMs());
  const d = new Date(baseMs);
  if (billingCycle === "Monthly") {
    d.setUTCMonth(d.getUTCMonth() + 1);
  } else {
    d.setUTCFullYear(d.getUTCFullYear() + 1);
  }
  return d;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Create a license
router.post("/", async (req, res) => {
  try {
    const data = cleanLicenseInput(req.body);
    const invalid = validateLicense(data);
    if (invalid) return res.status(400).json({ message: invalid });

    const warningDays = await getWarningDays(req.user.id);
    data.status = currentStatus(data.expiryDate, data.status, warningDays);
    data.licenseKey = encryptText(data.licenseKey);

    const license = await License.create({ ...data, owner: req.user.id });
    return res.status(201).json({
      message: "License saved successfully.",
      license: formatLicense(license, warningDays),
    });
  } catch (error) {
    return res.status(400).json({ message: "Could not save license.", error: error.message });
  }
});

// Get all licenses, with optional search, status, and vendor filter
router.get("/", async (req, res) => {
  try {
    const query = { owner: req.user.id };
    if (req.query.vendor) {
      query.vendor = { $regex: `^${escapeRegex(String(req.query.vendor).trim())}$`, $options: "i" };
    }
    if (req.query.search) {
      const safe = escapeRegex(req.query.search);
      query.$or = [
        { software: { $regex: safe, $options: "i" } },
        { vendor: { $regex: safe, $options: "i" } },
        { assignedTo: { $regex: safe, $options: "i" } },
      ];
    }
    const [warningDays, docs] = await Promise.all([
      getWarningDays(req.user.id),
      License.find(query).sort({ createdAt: -1 }),
    ]);

    let licenses = docs.map((doc) => formatLicense(doc, warningDays));
    if (req.query.status && req.query.status !== "All") {
      licenses = licenses.filter((x) => x.status === req.query.status);
    }
    return res.json({ licenses });
  } catch (error) {
    return res.status(500).json({ message: "Could not fetch licenses.", error: error.message });
  }
});

// Dashboard metrics
router.get("/dashboard", async (req, res) => {
  try {
    const [warningDays, docs] = await Promise.all([
      getWarningDays(req.user.id),
      License.find({ owner: req.user.id }).sort({ createdAt: -1 }),
    ]);
    const licenses = docs.map((doc) => formatLicense(doc, warningDays));

    const active = licenses.filter((x) => x.status === "Active").length;
    const expiring = licenses.filter((x) => x.status === "Expiring").length;
    const expired = licenses.filter((x) => x.status === "Expired").length;
    const pending = licenses.filter((x) => x.status === "Pending").length;

    let totalSpend = 0;
    let monthlySpend = 0;
    let totalSeats = 0;
    let usedSeats = 0;
    const vendorMap = new Map();

    licenses.forEach((x) => {
      const cost = Number(x.cost || 0);
      totalSpend += cost;
      if (x.billingCycle === "Monthly") monthlySpend += cost;
      else if (x.billingCycle === "Annual") monthlySpend += cost / 12;

      totalSeats += Number(x.totalSeats || 1);
      usedSeats += Number(x.usedSeats || 0);

      const displayVendor = x.vendor.trim();
      const key = displayVendor.toLowerCase();
      const existing = vendorMap.get(key) || { vendor: displayVendor, totalCost: 0, count: 0 };
      existing.totalCost += cost;
      existing.count += 1;
      vendorMap.set(key, existing);
    });

    const upcoming = licenses
      .filter((x) => x.status === "Expiring")
      .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
      .slice(0, 6);

    const spendByVendor = [...vendorMap.values()]
      .sort((a, b) => b.totalCost - a.totalCost)
      .slice(0, 6);

    return res.json({
      stats: {
        total: licenses.length,
        active,
        expiring,
        expired,
        pending,
        totalSpend,
        monthlySpend: Math.round(monthlySpend),
        totalSeats,
        usedSeats,
      },
      recent: licenses.slice(0, 6),
      upcoming,
      spendByVendor,
      vendorCount: vendorMap.size,
      warningDays,
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not load dashboard.", error: error.message });
  }
});

// Vendor summary
router.get("/vendors", async (req, res) => {
  try {
    const [warningDays, docs] = await Promise.all([
      getWarningDays(req.user.id),
      License.find({ owner: req.user.id }),
    ]);
    const licenses = docs.map((doc) => formatLicense(doc, warningDays));
    const map = new Map();

    licenses.forEach((license) => {
      const displayName = license.vendor.trim();
      const key = displayName.toLowerCase();
      const current = map.get(key) || {
        vendor: displayName,
        count: 0,
        activeCount: 0,
        expiringCount: 0,
        expiredCount: 0,
        totalCost: 0,
        totalSeats: 0,
        usedSeats: 0,
        nextExpiry: null,
      };
      current.count += 1;
      if (license.status === "Active") current.activeCount += 1;
      else if (license.status === "Expiring") current.expiringCount += 1;
      else if (license.status === "Expired") current.expiredCount += 1;
      current.totalCost += Number(license.cost || 0);
      current.totalSeats += Number(license.totalSeats || 1);
      current.usedSeats += Number(license.usedSeats || 0);
      if (
        license.status !== "Pending" &&
        (!current.nextExpiry || new Date(license.expiryDate) < new Date(current.nextExpiry))
      ) {
        current.nextExpiry = license.expiryDate;
      }
      map.set(key, current);
    });

    return res.json({
      vendors: [...map.values()].sort((a, b) => a.vendor.localeCompare(b.vendor)),
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not load vendors.", error: error.message });
  }
});

// Seed sample licenses for the current user (only when empty or forced)
router.post("/seed", async (req, res) => {
  try {
    const existingCount = await License.countDocuments({ owner: req.user.id });
    if (existingCount > 0 && !req.body?.force) {
      return res.status(409).json({ message: "You already have licenses in your account." });
    }
    const sample = buildSampleLicenses(req.user.id);
    await License.insertMany(sample);
    return res.status(201).json({ message: `Added ${sample.length} sample licenses.` });
  } catch (error) {
    return res.status(500).json({ message: "Could not load sample licenses.", error: error.message });
  }
});

// Renew a license
router.patch("/:id/renew", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid license ID." });
    }
    const existing = await License.findOne({ _id: req.params.id, owner: req.user.id });
    if (!existing) return res.status(404).json({ message: "License not found." });

    const newExpiry = req.body.newExpiryDate
      ? new Date(req.body.newExpiryDate)
      : defaultRenewedExpiry(existing.expiryDate, existing.billingCycle);

    if (Number.isNaN(newExpiry.getTime())) {
      return res.status(400).json({ message: "Please provide a valid renewal expiry date." });
    }
    if (newExpiry < new Date(existing.purchaseDate)) {
      return res.status(400).json({ message: "New expiry date cannot be earlier than purchase date." });
    }

    const newCost = req.body.cost !== undefined && req.body.cost !== "" ? Number(req.body.cost) : existing.cost;
    if (!Number.isFinite(newCost) || newCost < 0) {
      return res.status(400).json({ message: "Cost must be a valid non-negative number." });
    }

    const warningDays = await getWarningDays(req.user.id);
    existing.renewalHistory.push({
      renewedOn: new Date(),
      previousExpiry: existing.expiryDate,
      newExpiry,
      cost: newCost,
    });
    existing.expiryDate = newExpiry;
    existing.cost = newCost;
    existing.status = currentStatus(newExpiry, "Active", warningDays);

    await existing.save();
    return res.json({
      message: "License renewed successfully.",
      license: formatLicense(existing, warningDays),
    });
  } catch (error) {
    return res.status(400).json({ message: "Could not renew license.", error: error.message });
  }
});

// Update a license
router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid license ID." });
    const data = cleanLicenseInput(req.body);
    const invalid = validateLicense(data);
    if (invalid) return res.status(400).json({ message: invalid });

    const warningDays = await getWarningDays(req.user.id);
    data.status = currentStatus(data.expiryDate, data.status, warningDays);
    data.licenseKey = encryptText(data.licenseKey);

    const license = await License.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.id },
      data,
      { new: true, runValidators: true }
    );
    if (!license) return res.status(404).json({ message: "License not found." });
    return res.json({
      message: "License updated successfully.",
      license: formatLicense(license, warningDays),
    });
  } catch (error) {
    return res.status(400).json({ message: "Could not update license.", error: error.message });
  }
});

// Delete a license
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid license ID." });
    const license = await License.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!license) return res.status(404).json({ message: "License not found." });
    return res.json({ message: "License deleted successfully." });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete license.", error: error.message });
  }
});

module.exports = router;
