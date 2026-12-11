require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("./models/User");
const License = require("./models/License");
const { buildSampleLicenses } = require("./utils/sampleLicenses");

async function runSeed() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.error("Missing MONGO_URI or JWT_SECRET in .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB.");

  let demoUser = await User.findOne({ email: "demo@licenseloop.com" });
  if (!demoUser) {
    const hashedPassword = await bcrypt.hash("Demo@1234", 12);
    demoUser = await User.create({
      name: "Demo Admin",
      email: "demo@licenseloop.com",
      password: hashedPassword,
      role: "admin",
      currency: "INR",
      expiryWarningDays: 30,
    });
    console.log("Created demo user: demo@licenseloop.com / Demo@1234");
  }

  const users = await User.find({}, "_id email");
  let insertedTotal = 0;

  for (const user of users) {
    const existingCount = await License.countDocuments({ owner: user._id });
    if (existingCount === 0) {
      const sample = buildSampleLicenses(user._id);
      await License.insertMany(sample);
      insertedTotal += sample.length;
      console.log(`Seeded ${sample.length} sample licenses for ${user.email}`);
    } else {
      console.log(`Skipped ${user.email} (already has ${existingCount} licenses)`);
    }
  }

  console.log(`Done. Inserted ${insertedTotal} sample licenses total.`);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
