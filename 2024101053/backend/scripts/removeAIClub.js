/**
 * Remove AI Club organizer from the database.
 * Run: node scripts/removeAIClub.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/user');

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/2024101053');
    const result = await User.deleteOne({
      $or: [
        { email: 'aiclub@college.edu' },
        { organizerName: 'AI Club' }
      ]
    });
    if (result.deletedCount > 0) {
      console.log('AI Club removed successfully.');
    } else {
      console.log('AI Club not found (already removed or never created).');
    }
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

run();
