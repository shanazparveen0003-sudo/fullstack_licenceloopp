const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const protect = require("../middleware/auth");

const router = express.Router();

function createToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    currency: user.currency || "INR",
    expiryWarningDays: user.expiryWarningDays || 30,
  };
}

function hashResetCode(code) {
  return crypto.createHash("sha256").update(String(code || "").trim().toUpperCase()).digest("hex");
}

router.post("/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must contain at least 8 characters." });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: "An account with this email already exists." });

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashedPassword });

    return res.status(201).json({
      message: "Account created successfully.",
      token: createToken(user._id),
      user: publicUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not create account.", error: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }

    return res.json({
      message: "Signed in successfully.",
      token: createToken(user._id),
      user: publicUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not sign in.", error: error.message });
  }
});

router.get("/me", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({ message: "Could not load account.", error: error.message });
  }
});

router.patch("/profile", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("+password");
    if (!user) return res.status(404).json({ message: "User not found." });

    if (req.body.name !== undefined) {
      const name = String(req.body.name || "").trim();
      if (!name) return res.status(400).json({ message: "Name cannot be empty." });
      user.name = name;
    }

    if (req.body.currency !== undefined) {
      if (!["INR", "USD", "EUR"].includes(req.body.currency)) {
        return res.status(400).json({ message: "Currency must be INR, USD, or EUR." });
      }
      user.currency = req.body.currency;
    }

    if (req.body.expiryWarningDays !== undefined) {
      const days = Number(req.body.expiryWarningDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return res.status(400).json({ message: "Expiry warning days must be between 1 and 365." });
      }
      user.expiryWarningDays = days;
    }

    if (req.body.newPassword) {
      const currentPassword = String(req.body.currentPassword || "");
      const newPassword = String(req.body.newPassword || "");
      if (!currentPassword || !(await bcrypt.compare(currentPassword, user.password))) {
        return res.status(400).json({ message: "Current password is incorrect." });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ message: "New password must contain at least 8 characters." });
      }
      user.password = await bcrypt.hash(newPassword, 12);
    }

    await user.save();
    return res.json({ message: "Settings updated successfully.", user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({ message: "Could not update profile.", error: error.message });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.json({
        message: "If an account exists for that email, a reset code has been generated.",
      });
    }

    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    user.resetToken = hashResetCode(code);
    user.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    return res.json({
      message: "Reset code generated (valid for 15 minutes).",
      ...(process.env.NODE_ENV !== "production" ? { resetCode: code } : {}),
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not start password reset.", error: error.message });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim().toUpperCase();
    const newPassword = String(req.body.newPassword || "");

    if (!email || !code || !newPassword) {
      return res.status(400).json({ message: "Email, reset code, and new password are required." });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "Password must contain at least 8 characters." });
    }

    const user = await User.findOne({
      email,
      resetToken: hashResetCode(code),
      resetTokenExpires: { $gt: new Date() },
    }).select("+password +resetToken +resetTokenExpires");

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset code." });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.resetToken = undefined;
    user.resetTokenExpires = undefined;
    await user.save();

    return res.json({ message: "Password updated successfully. You can now sign in." });
  } catch (error) {
    return res.status(500).json({ message: "Could not reset password.", error: error.message });
  }
});

module.exports = router;
