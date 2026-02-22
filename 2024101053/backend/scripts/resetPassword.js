/**
 * Usage: node scripts/resetPassword.js <email> <newPassword>
 * Example: node scripts/resetPassword.js test@iiit.ac.in test123
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const [, , email, newPassword] = process.argv;

if (!email || !newPassword) {
    console.error('Usage: node scripts/resetPassword.js <email> <newPassword>');
    process.exit(1);
}

async function main() {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/2024101053';
    await mongoose.connect(uri);
    console.log('Connected to MongoDB:', uri);

    const User = require('../src/models/user');
    const user = await User.findOne({ email });
    if (!user) {
        console.error('No user found with email:', email);
        process.exit(1);
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ email }, { $set: { password: hashed } });

    console.log(`✅ Password for ${email} reset to: "${newPassword}"`);
    process.exit(0);
}

main().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
