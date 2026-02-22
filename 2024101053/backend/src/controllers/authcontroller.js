const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const PasswordResetRequest = require('../models/passwordResetRequest');
const Club = require('../models/club');

// Helper: normalize email for consistent storage and lookup
const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

// Helper: find user by email (case-insensitive - works with any stored casing)
const findUserByEmail = async (email) => {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const user = await User.findOne({ email: { $regex: new RegExp(`^${normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } });
  return user;
};

// ================= REGISTER (PARTICIPANT ONLY - 4.1.1) =================
// 4.1.1 IIIT: IIIT-issued email only, domain validation mandatory
// 4.1.1 Non-IIIT: standard email and password
// 4.1.2 Organizers: NO self-registration (Admin provisions)
// 4.1.3 Admin: NO UI registration (backend only)
exports.register = async (req, res) => {
  try {
    const {
      email,
      password,
      firstName,
      lastName,
      contactNumber,
      collegeOrOrgName,
      participanttype,
      interests
    } = req.body;

    if (!email || !password || !participanttype) {
      return res.status(400).json({ message: 'Email, password and participant type are required' });
    }

    if (participanttype !== 'IIIT' && participanttype !== 'NONIIIT') {
      return res.status(400).json({ message: 'Participant type must be IIIT or NONIIIT' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const emailNorm = normalizeEmail(email);

    const existing = await User.findOne({ email: { $regex: new RegExp(`^${emailNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } });
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    // 4.1.1: IIIT participants - IIIT-issued email domain validation mandatory
    if (participanttype === 'IIIT') {
      const allowed = (process.env.IIIT_EMAIL_DOMAINS || 'iiit.ac.in,students.iiit.ac.in').split(',').map(s => s.trim().toLowerCase());
      const domain = (email.split('@')[1] || '').toLowerCase();
      if (!domain || !allowed.includes(domain)) {
        return res.status(400).json({ message: `IIIT registration requires an IIIT-issued email domain: ${allowed.join(', ')}` });
      }
    }

    // 4.2: Passwords MUST be hashed using bcrypt; no plaintext storage
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      email: emailNorm,
      password: hashedPassword,
      firstName: firstName || '',
      lastName: lastName || '',
      contactNumber: contactNumber || '',
      collegeOrOrgName: collegeOrOrgName || '',
      participanttype,
      interests: Array.isArray(interests) ? interests : [],
      role: "participant"
    });

    await user.save();

    res.status(201).json({ message: "Registration successful" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= LOGIN (4.1, 4.2, 4.3) =================
// Supports: Participants, Organizers (Admin-provisioned), Admin (backend-provisioned)
// 4.2: JWT-based auth; 4.3: redirect to dashboard on success
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (user.role === 'organizer' && !user.isActive) {
      return res.status(403).json({ message: "Your account has been disabled by admin" });
    }

    // 4.2: bcrypt compare - no plaintext passwords
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // 4.2: JWT-based authentication
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'jwt-secret-key',
      { expiresIn: "7d" }
    );

    // 5: User Onboarding & Preferences - Check if participant needs onboarding
    const needsOnboarding = user.role === 'participant' && 
      (!user.interests || user.interests.length === 0);

    res.json({
      token,
      role: user.role,
      email: user.email,
      userId: user._id,
      needsOnboarding
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= DASHBOARD (generic) =================
exports.getDashboard = async (req, res) => {
  try {
    // protect middleware attaches user
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Not authenticated' });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= PROFILE =================
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -passwordResetToken -passwordResetExpires');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const u = user.toObject ? user.toObject() : user;
    u.isActive = u.isActive !== false;
    if (u.role === 'participant' && u.followingOrganizers?.length) {
      const orgs = await User.find({ _id: { $in: u.followingOrganizers }, role: 'organizer' })
        .select('_id organizerName').lean();
      u.followingOrganizerDetails = orgs;
    }
    res.json({
      message: 'Profile retrieved successfully',
      user: u
    });
  } catch (err) {
    res.status(500).json({ message: 'Error retrieving profile', error: err.message });
  }
};

// ================= UPDATE PROFILE =================
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      firstName,
      lastName,
      contactNumber,
      collegeOrOrgName,
      interests,
      followingOrganizerEmails
    } = req.body;

    const updates = {};

    // Update allowed fields
    if (firstName !== undefined) updates.firstName = firstName;
    if (lastName !== undefined) updates.lastName = lastName;
    if (contactNumber !== undefined) updates.contactNumber = contactNumber;
    if (collegeOrOrgName !== undefined) updates.collegeOrOrgName = collegeOrOrgName;
    if (Array.isArray(interests)) updates.interests = interests;

    // Convert organizer emails to IDs
    if (Array.isArray(followingOrganizerEmails) && followingOrganizerEmails.length > 0) {
      const organizers = await User.find({
        email: { $in: followingOrganizerEmails },
        role: 'organizer'
      }).select('_id');
      updates.followingOrganizers = organizers.map(o => o._id);
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updates, { new: true }).select('-password -passwordResetToken -passwordResetExpires');

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= CHANGE PASSWORD =================
exports.changePassword = async (req, res) => {
  try {
    const userId = req.user._id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'New passwords do not match' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Organizers cannot change passwords themselves; must request admin reset
    if (user.role === 'organizer') {
      return res.status(403).json({ message: 'Organizers must request password reset via admin' });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= LOGOUT =================
exports.logout = async (req, res) => {
  res.json({ message: "Logged out successfully" });
};

// ================= GET ALL ORGANIZERS =================
exports.getAllOrganizers = async (req, res) => {
  try {
    const organizers = await User.find({ role: 'organizer', isActive: true })
      .select('_id email organizerName organizerCategory organizerDescription contactEmail role')
      .lean();

    res.status(200).json({ organizers });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= GET ORGANIZER DETAILS =================
exports.getOrganizerDetails = async (req, res) => {
  try {
    const { organizerId } = req.params;
    const organizer = await User.findById(organizerId)
      .select('_id email organizerName organizerCategory organizerDescription contactEmail role')
      .lean();

    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    res.status(200).json({ organizer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= FOLLOW ORGANIZER =================
exports.followOrganizer = async (req, res) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user._id;

    const organizer = await User.findById(organizerId);
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    const user = await User.findById(userId);
    if (user.followingOrganizers.includes(organizerId)) {
      return res.status(400).json({ message: 'Already following this organizer' });
    }

    user.followingOrganizers.push(organizerId);
    await user.save();

    res.status(200).json({ message: 'Following organizer successfully', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= UNFOLLOW ORGANIZER =================
exports.unfollowOrganizer = async (req, res) => {
  try {
    const { organizerId } = req.params;
    const userId = req.user._id;

    const user = await User.findById(userId);
    user.followingOrganizers = user.followingOrganizers.filter(
      id => id.toString() !== organizerId
    );
    await user.save();

    res.status(200).json({ message: 'Unfollowed organizer successfully', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= GET ORGANIZER PROFILE (10.5) =================
exports.getOrganizerProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId);

    if (!user || user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can access this' });
    }

    res.json({
      email: user.email,
      organizerName: user.organizerName || '',
      organizerCategory: user.organizerCategory || '',
      organizerDescription: user.organizerDescription || '',
      contactEmail: user.contactEmail || '',
      contactNumber: user.contactNumber || '',
      discordWebhook: user.discordWebhook || ''
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= UPDATE ORGANIZER PROFILE (10.5) =================
exports.updateOrganizerProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      organizerName,
      organizerCategory,
      organizerDescription,
      contactEmail,
      contactNumber,
      discordWebhook
    } = req.body;

    const user = await User.findById(userId);
    if (!user || user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can access this' });
    }

    // Update organizer fields
    if (organizerName) user.organizerName = organizerName;
    if (organizerCategory) user.organizerCategory = organizerCategory;
    if (organizerDescription) user.organizerDescription = organizerDescription;
    if (contactEmail) user.contactEmail = contactEmail;
    if (contactNumber) user.contactNumber = contactNumber;
    if (discordWebhook) user.discordWebhook = discordWebhook;

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      email: user.email,
      organizerName: user.organizerName,
      organizerCategory: user.organizerCategory,
      organizerDescription: user.organizerDescription,
      contactEmail: user.contactEmail,
      contactNumber: user.contactNumber,
      discordWebhook: user.discordWebhook
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: GET DASHBOARD STATS (11.1) =================
exports.getAdminStats = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const totalOrganizers = await User.countDocuments({ role: 'organizer' });
    const totalParticipants = await User.countDocuments({ role: 'participant' });
    const Event = require('../models/event');
    const Registration = require('../models/registration');
    const activeEvents = await Event.countDocuments({ status: { $in: ['PUBLISHED', 'ONGOING'] } });
    const totalRegistrations = await Registration.countDocuments();

    res.json({
      totalOrganizers,
      totalParticipants,
      activeEvents,
      totalRegistrations
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: GET ALL ORGANIZERS (11.2) =================
exports.getAdminOrganizers = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const organizers = await User.find({ role: 'organizer' })
      .select('_id email firstName lastName organizerName organizerCategory organizerDescription contactEmail contactNumber clubId clubName isActive createdAt')
      .lean();

    res.json({ organizers });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: CREATE NEW ORGANIZER (11.2) =================
exports.createOrganizerByAdmin = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const {
      email,
      firstName,
      lastName,
      organizerName,
      organizerCategory,
      organizerDescription,
      contactEmail,
      clubId,
      clubName,
      contactNumber
    } = req.body;

    if (!organizerName || !clubId || !clubName) {
      return res.status(400).json({ message: 'organizerName, clubId and clubName are required' });
    }

    const baseLocal = (clubId || organizerName || 'organizer')
      .toString()
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
    const generatedEmail = `${baseLocal || 'organizer'}${Date.now().toString().slice(-5)}@clubs.iiit.ac.in`;
    const loginEmail = (email && String(email).trim().toLowerCase()) || generatedEmail;

    const existing = await User.findOne({ email: loginEmail });
    if (existing) return res.status(400).json({ message: 'Generated/provided login email already exists. Retry.' });

    const tempPassword = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    // 6.2 Organizer Details: Organizer Name, Category, Description, Contact Email
    const organizer = new User({
      email: loginEmail,
      password: hashedPassword,
      role: 'organizer',
      firstName: firstName || '',
      lastName: lastName || '',
      organizerName,
      organizerCategory: organizerCategory || clubName || '',
      organizerDescription: organizerDescription || '',
      contactEmail: contactEmail || loginEmail,
      clubId,
      clubName,
      contactNumber: contactNumber || '',
      isActive: true
    });

    await organizer.save();

    res.status(201).json({
      message: 'Organizer created successfully',
      email: organizer.email,
      tempPassword,
      organizer
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: CLUB MANAGEMENT =================
exports.createClub = async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only admins can access this' });

    const { clubId, name, description } = req.body;
    if (!clubId || !name) return res.status(400).json({ message: 'clubId and name are required' });

    const existing = await Club.findOne({ clubId });
    if (existing) return res.status(400).json({ message: 'Club with this clubId already exists' });

    const club = new Club({ clubId, name, description, createdBy: req.user._id });
    await club.save();

    res.status(201).json({ message: 'Club created', club });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteClub = async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only admins can access this' });

    const { clubId } = req.params;
    const club = await Club.findOneAndDelete({ clubId });
    if (!club) return res.status(404).json({ message: 'Club not found' });

    // Unlink club from users
    await User.updateMany({ clubId: clubId }, { $unset: { clubId: '', clubName: '' } });

    res.json({ message: 'Club deleted', club });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getClubs = async (req, res) => {
  try {
    const clubs = await Club.find().lean();
    res.json({ clubs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: DISABLE ORGANIZER (11.2) =================
exports.disableOrganizerByAdmin = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const { organizerId } = req.params;
    const organizer = await User.findById(organizerId);

    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    organizer.isActive = false;
    await organizer.save();

    res.json({ message: 'Organizer disabled successfully', organizer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: ENABLE ORGANIZER (11.2) =================
exports.enableOrganizerByAdmin = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const { organizerId } = req.params;
    const organizer = await User.findById(organizerId);

    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    organizer.isActive = true;
    await organizer.save();

    res.json({ message: 'Organizer enabled successfully', organizer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: DELETE ORGANIZER (11.2) =================
exports.deleteOrganizerByAdmin = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const { organizerId } = req.params;
    const organizer = await User.findByIdAndDelete(organizerId);

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    res.json({ message: 'Organizer deleted permanently', organizer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: GET PASSWORD RESET REQUESTS =================
exports.getPasswordResetRequests = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const requests = await PasswordResetRequest.find()
      .populate('processedBy', 'email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ requests });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: APPROVE PASSWORD RESET REQUEST =================
exports.approvePasswordResetRequest = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const { requestId } = req.params;
    const request = await PasswordResetRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ message: 'Request already processed' });

    const user = await User.findById(request.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const newPassword = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
    const hashed = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ _id: user._id }, { $set: { password: hashed } });

    const adminComment = (req.body?.comment || '').trim();
    request.status = 'approved';
    request.adminResponse = adminComment || `Password reset approved by admin at ${new Date().toISOString()}`;
    request.processedBy = req.user._id;
    request.processedAt = new Date();
    await request.save();

    // In production we'd email the password to user.contactEmail; for now log
    console.log(`Password for ${user.email} reset by admin. Temporary password: ${newPassword}`);

    res.json({ message: 'Password reset successfully', temporaryPassword: newPassword });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= ADMIN: REJECT PASSWORD RESET REQUEST =================
exports.rejectPasswordResetRequest = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can access this' });
    }

    const { requestId } = req.params;
    const request = await PasswordResetRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ message: 'Request already processed' });

    const adminComment = (req.body?.comment || '').trim();
    request.status = 'rejected';
    request.adminResponse = adminComment || `Rejected by admin at ${new Date().toISOString()}`;
    request.processedBy = req.user._id;
    request.processedAt = new Date();
    await request.save();

    res.json({ message: 'Request rejected' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= USER: CREATE PASSWORD RESET REQUEST =================
exports.requestPasswordReset = async (req, res) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    // Create a password reset request for admin review
    const existing = await PasswordResetRequest.findOne({ userId: user._id, status: 'pending' });
    if (existing) return res.status(400).json({ message: 'A pending request already exists' });

    const reason = (req.body?.reason || '').trim();
    if (user.role === 'organizer' && !reason) {
      return res.status(400).json({ message: 'Reason is required for organizer reset requests' });
    }

    const pr = new PasswordResetRequest({
      userId: user._id,
      email: user.email,
      role: user.role,
      reason,
      organizerName: user.organizerName || '',
      clubName: user.clubName || ''
    });
    await pr.save();

    res.status(201).json({ message: 'Password reset request submitted to admin' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyPasswordResetRequests = async (req, res) => {
  try {
    const requests = await PasswordResetRequest.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ requests });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= USER: SAVE PREFERENCES (ONBOARDING & PROFILE) =================
exports.savePreferences = async (req, res) => {
  try {
    const userId = req.user._id;
    const { areasOfInterest, clubsToFollow } = req.body;

    const updates = {};
    if (Array.isArray(areasOfInterest)) {
      updates.interests = areasOfInterest;
    }

    if (Array.isArray(clubsToFollow)) {
      // store as provided (IDs or identifiers)
      updates.followingOrganizers = clubsToFollow;
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updates, { new: true }).select('-password');

    res.json({ message: 'Preferences saved', user: updatedUser });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
