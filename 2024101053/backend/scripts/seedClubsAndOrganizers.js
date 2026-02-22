/**
 * Seed script: Creates all 16 clubs and their organizer accounts.
 * Run: node scripts/seedClubsAndOrganizers.js
 * Section 6.2: Each organizer has Organizer Name, Category, Description, Contact Email
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/user');
const Club = require('../src/models/club');

const CLUBS = [
  { clubId: 'HACK', name: 'Hacking Club', category: 'Hacking & Cybersecurity', description: 'Ethical hacking and cybersecurity' },
  { clubId: 'LANG', name: 'Language Club', category: 'Languages & Linguistics', description: 'Languages and linguistics' },
  { clubId: 'ASTRO', name: 'Astronautics Club', category: 'Astronautics & Space', description: 'Space and astronautics' },
  { clubId: 'DANCE', name: 'The Dance Crew', category: 'Dance', description: 'Dance and performance' },
  { clubId: 'GAME', name: 'The Gaming Club', category: 'Gaming', description: 'Gaming and esports' },
  { clubId: 'ELEC', name: 'Electronics and Robotics Club', category: 'Electronics & Robotics', description: 'Electronics and robotics' },
  { clubId: 'PROG', name: 'Programming Club', category: 'Programming', description: 'Programming and coding' },
  { clubId: 'OSS', name: 'Open Source Developers Group', category: 'Open Source', description: 'Open source development' },
  { clubId: 'SPORT', name: 'Amateur Sports Enthusiasts Club', category: 'Sports & Fitness', description: 'Sports and fitness' },
  { clubId: 'CYCLO', name: 'Cyclorama', category: 'Photography & Media', description: 'Photography and media' },
  { clubId: 'DECORE', name: 'Decore - The Design Club', category: 'Design', description: 'Design and aesthetics' },
  { clubId: 'ROUGE', name: 'Rouge - The Fashion Club', category: 'Fashion', description: 'Fashion and style' },
  { clubId: 'SKATE', name: 'Skateboarding Club', category: 'Skateboarding', description: 'Skateboarding' },
  { clubId: 'ART', name: 'Art Society', category: 'Art', description: 'Art and creativity' },
  { clubId: 'CHESS', name: 'The Chess Club', category: 'Chess', description: 'Chess' },
  { clubId: 'MUSIC', name: 'The Music Club', category: 'Music', description: 'Music and performance' }
];

let mongod = null;

async function run() {
  try {
    // Try to connect to MongoDB
    try {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/2024101053', {
        serverSelectionTimeoutMS: 3000
      });
      console.log('Connected to MongoDB');
    } catch (err) {
      console.log('MongoDB not available, starting in-memory database...');
      mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      console.log('Connected to in-memory MongoDB');
    }

    for (const c of CLUBS) {
      const email = `${c.clubId.toLowerCase()}@clubs.iiit.ac.in`;

      let club = await Club.findOne({ clubId: c.clubId });
      if (!club) {
        club = new Club({
          clubId: c.clubId,
          name: c.name,
          description: c.description
        });
        await club.save();
        console.log(`Created club: ${c.name}`);
      }

      let org = await User.findOne({ email });
      if (!org) {
        const hashed = await bcrypt.hash('club123', 10);
        org = new User({
          email,
          password: hashed,
          role: 'organizer',
          firstName: c.name.split(' ')[0] || 'Club',
          lastName: 'Organizer',
          organizerName: c.name,
          organizerCategory: c.category,
          organizerDescription: c.description,
          contactEmail: email,
          clubId: c.clubId,
          clubName: c.name,
          isActive: true
        });
        await org.save();
        console.log(`Created organizer: ${c.name} (${email})`);
      }
    }

    console.log('Seed complete.');
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    if (mongod) {
      await mongod.stop();
    }
    process.exit(1);
  }
}

run();
