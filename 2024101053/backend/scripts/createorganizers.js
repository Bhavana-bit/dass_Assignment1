const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const User = require("../src/models/user");

dotenv.config();

// DEPRECATED: Use seedClubsAndOrganizers.js for seeding clubs.
// AI Club has been removed. Run: node scripts/seedClubsAndOrganizers.js
async function createOrganizer() {
  console.log("Use: node scripts/seedClubsAndOrganizers.js to seed all 16 clubs.");
  process.exit(0);
}

createOrganizer();
