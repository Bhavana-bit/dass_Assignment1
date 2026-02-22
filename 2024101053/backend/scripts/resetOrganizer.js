const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const User = require("../src/models/user");

dotenv.config();

// DEPRECATED: AI Club has been removed.
// Use: node scripts/removeAIClub.js to remove AI Club, or seedClubsAndOrganizers.js for clubs.
async function resetOrganizer() {
  console.log("AI Club removed from project. Use: node scripts/seedClubsAndOrganizers.js");
  process.exit(0);
}

resetOrganizer();
