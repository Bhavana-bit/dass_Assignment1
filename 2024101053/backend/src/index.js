const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");
const { MongoMemoryServer } = require('mongodb-memory-server');

dotenv.config();

const app = express();

// Configure CORS origins from environment (comma-separated)
const corsOrigins = process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:5000'];
app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (e.g. mobile apps, curl)
    if (!origin) return callback(null, true);
    if (corsOrigins.indexOf(origin) !== -1) {
      return callback(null, true);
    } else {
      return callback(new Error('CORS policy: Origin not allowed'), false);
    }
  }
}));
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, "..")));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

const authRoutes = require("./routes/auth");
const eventRoutes = require("./routes/events");

app.use("/auth", authRoutes);
app.use("/events", eventRoutes);

app.get("/", (req, res) => {
  res.send("Backend running successfully 🚀");
});

// Return consistent JSON for oversized payloads (e.g. large payment-proof images)
app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "Uploaded image is too large. Please use an image under 20MB." });
  }
  return next(err);
});

async function startServer() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to DB');
  } catch (err) {
    console.error('Failed to connect to MongoDB at', process.env.MONGO_URI, err.message);
    console.log('Falling back to in-memory MongoDB for development...');
    try {
      const mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      console.log('Connected to in-memory MongoDB');
    } catch (memErr) {
      console.error('Failed to start in-memory MongoDB:', memErr.message);
      process.exit(1);
    }
  }

  const PORT = process.env.PORT || 5000;

  // 4.1.3: Admin is the first user - provisioned by backend only, no UI for Admin registration
  try {
    const User = require('./models/user');
    const bcrypt = require('bcryptjs');
    const totalUsers = await User.countDocuments();
    const adminExists = await User.exists({ role: 'admin' });
    if (totalUsers === 0 || !adminExists) {
      if (adminExists) {
        console.log('Admin already exists');
      } else {
        console.log('No admin user found. Creating initial admin (first user in system)...');
        const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
        const adminPassword = process.env.ADMIN_PASSWORD || 'adminpassword';
        const hashedPassword = await bcrypt.hash(adminPassword, 10);

        const adminUser = new User({
          email: adminEmail,
          password: hashedPassword,
          role: 'admin',
          isActive: true
        });
        await adminUser.save();
        console.log(`Admin user created with email: ${adminEmail}`);
      }
    }
  } catch (err) {
    console.error('Error seeding admin user:', err.message);
  }

  // 5: Seed clubs and organizers on startup
  try {
    const User = require('./models/user');
    const Club = require('./models/club');
    const bcrypt = require('bcryptjs');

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

    const existingClubs = await Club.countDocuments();
    if (existingClubs === 0) {
      console.log('Seeding clubs and organizers...');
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
        }
      }
      console.log('Clubs and organizers seeded successfully');
    }
  } catch (err) {
    console.error('Error seeding clubs:', err.message);
  }

  app.listen(PORT, () => console.log(`Backend running successfully on port ${PORT}`));
}

startServer();
