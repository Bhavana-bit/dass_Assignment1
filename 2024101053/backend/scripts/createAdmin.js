#!/usr/bin/env node

/**
 * Admin Seed Script
 * 
 * This script creates the first admin user in the system.
 * Run this once during application setup:
 * 
 *   node backend/scripts/createAdmin.js
 * 
 * You'll be prompted for admin email and password.
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const User = require("../models/user");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (prompt) => {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
};

const createAdmin = async () => {
  try {
    console.log("\n==========================================");
    console.log("   ADMIN USER CREATION SCRIPT");
    console.log("==========================================\n");

    // Connect to MongoDB
    console.log("Connecting to MongoDB...");
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✓ Connected to MongoDB\n");

    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: "admin" });
    if (existingAdmin) {
      console.log("❌ Admin already exists!");
      console.log(`   Email: ${existingAdmin.email}`);
      console.log("\nCannot create another admin. System supports only one admin.");
      rl.close();
      process.exit(1);
    }

    // Get admin email
    const email = await question("Enter admin email: ");
    if (!email || !email.includes("@")) {
      console.log("❌ Invalid email format!");
      rl.close();
      process.exit(1);
    }

    // Check if email already used
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log("❌ This email is already registered!");
      rl.close();
      process.exit(1);
    }

    // Get password
    const password = await question("Enter admin password (min 6 characters): ");
    if (password.length < 6) {
      console.log("❌ Password must be at least 6 characters!");
      rl.close();
      process.exit(1);
    }

    // Confirm password
    const confirmPassword = await question("Confirm password: ");
    if (password !== confirmPassword) {
      console.log("❌ Passwords do not match!");
      rl.close();
      process.exit(1);
    }

    // Hash password
    console.log("\nProcessing...");
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin
    const admin = new User({
      email,
      password: hashedPassword,
      role: "admin",
      isActive: true,
      firstName: "System",
      lastName: "Administrator"
    });

    await admin.save();

    console.log("\n✓ Admin user created successfully!");
    console.log("\nAdmin Details:");
    console.log(`  Email: ${email}`);
    console.log(`  Role: admin`);
    console.log(`  ID: ${admin._id}`);
    console.log("\n✓ You can now login with these credentials");
    console.log("==========================================\n");

    rl.close();
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Error creating admin:", error.message);
    rl.close();
    process.exit(1);
  } finally {
    mongoose.disconnect();
  }
};

// Run the script
createAdmin();
