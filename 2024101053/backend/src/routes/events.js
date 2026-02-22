const express = require("express");
const router = express.Router();

const {
  createEvent,
  updateEvent,
  getEventDetails,
  getAllEvents,
  registerForEvent,
  purchaseMerchandise,
  getMerchandisePurchaseHistory,
  getMerchandiseEventDetails,
  updateMerchandisePurchaseStatus,
  getOrganizerMerchandiseOrders,
  getParticipationHistory,
  getTicketDetails,
  getOrganizerEvents,
  getOrganizerAllEvents,
  getEventAnalytics,
  getOrganizerEventDetails,
  getEventParticipants
} = require("../controllers/eventcontroller");

const {
  createTeam,
  inviteMembers,
  joinByCode,
  respondToInvite,
  getMyTeams,
  getTeamDetails,
  getEventTeams,
  getPendingInvites,
  sendTeamMessage,
  getTeamMessages,
  updateTypingStatus,
  teamPresenceHeartbeat,
  getTeamPresence
} = require("../controllers/teamController");

const { protect } = require("../middleware/authmiddleware");

// Public routes
router.get("/", getAllEvents);
router.get("/organizer/:organizerId", getOrganizerEvents);

// Organizer creates event
router.post("/", protect, createEvent);

// Organizer updates event
router.put("/:eventId", protect, updateEvent);

// Organizer dashboard endpoints
router.get("/organizer-dashboard/events", protect, getOrganizerAllEvents);
router.get("/organizer-dashboard/analytics", protect, getEventAnalytics);

// Organizer event management endpoints
router.get("/organizer-event/:eventId/details", protect, getOrganizerEventDetails);
router.get("/organizer-event/:eventId/participants", protect, getEventParticipants);
router.get("/organizer-event/:eventId/orders", protect, getOrganizerMerchandiseOrders);
router.get("/organizer-event/:eventId/teams", protect, getEventTeams);

// Team routes
router.post("/teams/create", protect, createTeam);
router.post("/teams/:teamId/invite", protect, inviteMembers);
router.post("/teams/join", protect, joinByCode);
router.put("/teams/:teamId/respond", protect, respondToInvite);
router.get("/teams/my", protect, getMyTeams);
router.get("/teams/invites", protect, getPendingInvites);
router.get("/teams/:teamId", protect, getTeamDetails);
router.get("/teams/:teamId/chat/messages", protect, getTeamMessages);
router.post("/teams/:teamId/chat/messages", protect, sendTeamMessage);
router.post("/teams/:teamId/chat/typing", protect, updateTypingStatus);
router.post("/teams/:teamId/chat/presence", protect, teamPresenceHeartbeat);
router.get("/teams/:teamId/chat/presence", protect, getTeamPresence);

// Get event details
router.get("/:eventId", getEventDetails);

// Get merchandise event details
router.get("/:eventId/merchandise/details", getMerchandiseEventDetails);

// Participant registers for normal event
router.post("/:eventId/register", protect, registerForEvent);

// Purchase merchandise
router.post("/:eventId/purchase", protect, purchaseMerchandise);

// Get merchandise purchase history
router.get("/merchandise/history/all", protect, getMerchandisePurchaseHistory);

// Update merchandise purchase status (organizer only)
router.put("/merchandise/:purchaseId/status", protect, updateMerchandisePurchaseStatus);

// Get participation history
router.get("/history/all", protect, getParticipationHistory);

// Get specific ticket
router.get("/ticket/:ticketId", protect, getTicketDetails);

module.exports = router;
