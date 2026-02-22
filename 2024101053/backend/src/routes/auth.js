const express = require("express");
const router = express.Router();

const {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  logout,
  getAllOrganizers,
  getOrganizerDetails,
  followOrganizer,
  unfollowOrganizer,
  getOrganizerProfile,
  updateOrganizerProfile,
  getAdminStats,
  getAdminOrganizers,
  createOrganizerByAdmin,
  disableOrganizerByAdmin,
  enableOrganizerByAdmin,
  deleteOrganizerByAdmin,
  getPasswordResetRequests,
  approvePasswordResetRequest,
  rejectPasswordResetRequest,
  requestPasswordReset,
  savePreferences,
  getMyPasswordResetRequests
} = require("../controllers/authcontroller");

const { protect } = require("../middleware/authmiddleware");
const authorize = require("../middleware/authorize");

// ===== PUBLIC ROUTES (no auth required) =====
router.post("/register", register);
router.post("/login", login);
router.get("/organizers", getAllOrganizers);
router.get("/organizers/:organizerId", getOrganizerDetails);

// ===== PROTECTED ROUTES (any authenticated user) =====
router.get('/dashboard', protect, require('../controllers/authcontroller').getDashboard);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);
router.post("/change-password", protect, changePassword);
router.post("/logout", protect, logout);
router.post('/password-reset-request', protect, requestPasswordReset);
router.get('/password-reset-request/mine', protect, getMyPasswordResetRequests);

// ===== PARTICIPANT-ONLY ROUTES =====
router.put('/preferences', protect, authorize('participant'), savePreferences);
router.post("/organizers/:organizerId/follow", protect, authorize('participant'), followOrganizer);
router.post("/organizers/:organizerId/unfollow", protect, authorize('participant'), unfollowOrganizer);

// ===== ORGANIZER-ONLY ROUTES (10.5) =====
router.get("/organizer-profile", protect, authorize('organizer'), getOrganizerProfile);
router.put("/organizer-profile", protect, authorize('organizer'), updateOrganizerProfile);

// ===== ADMIN-ONLY ROUTES (11.1 & 11.2) =====
router.get("/admin/stats", protect, authorize('admin'), getAdminStats);
router.get("/admin/organizers", protect, authorize('admin'), getAdminOrganizers);
router.post("/admin/organizers", protect, authorize('admin'), createOrganizerByAdmin);
router.put("/admin/organizers/:organizerId/disable", protect, authorize('admin'), disableOrganizerByAdmin);
router.put("/admin/organizers/:organizerId/enable", protect, authorize('admin'), enableOrganizerByAdmin);
router.delete("/admin/organizers/:organizerId", protect, authorize('admin'), deleteOrganizerByAdmin);
// Club management (admin only)
router.post('/admin/clubs', protect, authorize('admin'), require('../controllers/authcontroller').createClub);
router.get('/admin/clubs', protect, authorize('admin'), require('../controllers/authcontroller').getClubs);
router.delete('/admin/clubs/:clubId', protect, authorize('admin'), require('../controllers/authcontroller').deleteClub);
router.get("/admin/password-reset-requests", protect, authorize('admin'), getPasswordResetRequests);
router.put("/admin/password-reset-requests/:requestId/approve", protect, authorize('admin'), approvePasswordResetRequest);
router.put("/admin/password-reset-requests/:requestId/reject", protect, authorize('admin'), rejectPasswordResetRequest);

module.exports = router;
