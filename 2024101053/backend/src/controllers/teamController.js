const Team = require("../models/team");
const TeamMessage = require("../models/teamMessage");
const Event = require("../models/event");
const Registration = require("../models/registration");
const Ticket = require("../models/ticket");
const User = require("../models/user");
const { generateQRCode, generateTicketId } = require("../utils/qrGenerator");
const { sendNormalEventTicket } = require("../utils/emailService");

const isAcceptedTeamMember = (team, user) => {
  if (team.leader.toString() === user._id.toString()) return true;
  return team.members.some(
    (m) =>
      m.status === "ACCEPTED" &&
      ((m.user && m.user.toString() === user._id.toString()) ||
        m.email.toLowerCase() === user.email.toLowerCase())
  );
};

const updatePresence = (team, userId) => {
  const existing = team.chatPresence.find((p) => p.user && p.user.toString() === userId.toString());
  if (existing) {
    existing.lastSeenAt = new Date();
  } else {
    team.chatPresence.push({ user: userId, lastSeenAt: new Date() });
  }
};

exports.createTeam = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can create teams" });
    }
    const { eventId, teamName, maxSize } = req.body;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (event.eventType !== "HACKATHON") {
      return res.status(400).json({ message: "Teams can only be created for hackathon events" });
    }
    if (new Date() > event.registrationDeadline) {
      return res.status(400).json({ message: "Registration deadline has passed" });
    }
    if (event.registrationCount >= event.registrationLimit) {
      return res.status(400).json({ message: "Event is full" });
    }

    const size = Math.min(Math.max(maxSize || event.teamMaxSize, event.teamMinSize), event.teamMaxSize);

    const existingTeam = await Team.findOne({ event: eventId, leader: req.user._id });
    if (existingTeam) {
      return res.status(400).json({ message: "You already have a team for this event" });
    }

    const memberOfTeam = await Team.findOne({
      event: eventId,
      "members.user": req.user._id,
      "members.status": "ACCEPTED"
    });
    if (memberOfTeam) {
      return res.status(400).json({ message: "You are already in a team for this event" });
    }

    const team = new Team({
      event: eventId,
      name: teamName,
      leader: req.user._id,
      maxSize: size,
      members: [{
        user: req.user._id,
        email: req.user.email,
        status: "ACCEPTED",
        respondedAt: new Date()
      }],
      chatPresence: [{ user: req.user._id, lastSeenAt: new Date() }]
    });
    await team.save();

    res.status(201).json({
      message: "Team created successfully",
      team: { _id: team._id, name: team.name, inviteCode: team.inviteCode, maxSize: team.maxSize, status: team.status }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.inviteMembers = async (req, res) => {
  try {
    const { teamId } = req.params;
    const { emails } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ message: "Provide an array of emails to invite" });
    }

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (team.leader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Only the team leader can invite members" });
    }
    if (team.status !== "FORMING") {
      return res.status(400).json({ message: "Team is already complete or cancelled" });
    }

    const currentMemberCount = team.members.length;
    if (currentMemberCount + emails.length > team.maxSize) {
      return res.status(400).json({ message: `Can only invite ${team.maxSize - currentMemberCount} more members` });
    }

    const invited = [];
    for (const email of emails) {
      const normalizedEmail = email.trim().toLowerCase();
      const existing = team.members.find(m => m.email.toLowerCase() === normalizedEmail);
      if (existing) continue;

      const user = await User.findOne({ email: normalizedEmail, role: "participant" });
      team.members.push({
        user: user ? user._id : null,
        email: normalizedEmail,
        status: "PENDING"
      });
      invited.push(normalizedEmail);
    }

    await team.save();
    res.json({ message: `Invited ${invited.length} member(s)`, invited, team });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.joinByCode = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can join teams" });
    }
    const { inviteCode } = req.body;
    const team = await Team.findOne({ inviteCode: inviteCode.toUpperCase() });
    if (!team) return res.status(404).json({ message: "Invalid invite code" });
    if (team.status !== "FORMING") {
      return res.status(400).json({ message: "Team is no longer accepting members" });
    }

    const event = await Event.findById(team.event);
    if (new Date() > event.registrationDeadline) {
      return res.status(400).json({ message: "Registration deadline has passed" });
    }

    const alreadyMember = team.members.find(
      m => m.user && m.user.toString() === req.user._id.toString() && m.status === "ACCEPTED"
    );
    if (alreadyMember) {
      return res.status(400).json({ message: "You are already in this team" });
    }

    const otherTeam = await Team.findOne({
      event: team.event,
      _id: { $ne: team._id },
      $or: [
        { leader: req.user._id },
        { "members.user": req.user._id, "members.status": "ACCEPTED" }
      ]
    });
    if (otherTeam) {
      return res.status(400).json({ message: "You are already in another team for this event" });
    }

    const acceptedCount = team.members.filter(m => m.status === "ACCEPTED").length;
    if (acceptedCount >= team.maxSize) {
      return res.status(400).json({ message: "Team is already full" });
    }

    const pendingInvite = team.members.find(
      m => m.email.toLowerCase() === req.user.email.toLowerCase() && m.status === "PENDING"
    );

    if (pendingInvite) {
      pendingInvite.user = req.user._id;
      pendingInvite.status = "ACCEPTED";
      pendingInvite.respondedAt = new Date();
    } else {
      team.members.push({
        user: req.user._id,
        email: req.user.email,
        status: "ACCEPTED",
        respondedAt: new Date()
      });
    }

    const newAcceptedCount = team.members.filter(m => m.status === "ACCEPTED").length;
    if (newAcceptedCount >= team.maxSize) {
      team.status = "COMPLETE";
      await team.save();
      await completeTeamRegistration(team, event);
    } else {
      await team.save();
    }

    res.json({
      message: team.status === "COMPLETE"
        ? "Joined team! Team is now complete and registered."
        : "Joined team successfully",
      team
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.respondToInvite = async (req, res) => {
  try {
    const { teamId } = req.params;
    const { accept } = req.body;

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });

    const member = team.members.find(
      m => m.email.toLowerCase() === req.user.email.toLowerCase() && m.status === "PENDING"
    );
    if (!member) {
      return res.status(400).json({ message: "No pending invitation found for you" });
    }

    if (accept) {
      const otherTeam = await Team.findOne({
        event: team.event,
        _id: { $ne: team._id },
        $or: [
          { leader: req.user._id },
          { "members.user": req.user._id, "members.status": "ACCEPTED" }
        ]
      });
      if (otherTeam) {
        return res.status(400).json({ message: "You are already in another team for this event" });
      }

      member.user = req.user._id;
      member.status = "ACCEPTED";
      member.respondedAt = new Date();

      const acceptedCount = team.members.filter(m => m.status === "ACCEPTED").length;
      if (acceptedCount >= team.maxSize) {
        team.status = "COMPLETE";
        await team.save();
        const event = await Event.findById(team.event);
        await completeTeamRegistration(team, event);
      } else {
        await team.save();
      }
    } else {
      member.status = "REJECTED";
      member.respondedAt = new Date();
      await team.save();
    }

    res.json({ message: accept ? "Invitation accepted" : "Invitation declined", team });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

async function completeTeamRegistration(team, event) {
  const ticketIds = [];
  const acceptedMembers = team.members.filter(m => m.status === "ACCEPTED");

  for (const member of acceptedMembers) {
    if (!member.user) continue;
    const participant = await User.findById(member.user);
    if (!participant) continue;

    const existing = await Registration.findOne({ event: event._id, participant: member.user });
    if (existing) continue;

    const ticketId = generateTicketId(event._id, member.user);
    const qrCode = generateQRCode(ticketId, participant.email, event.name);

    const registration = new Registration({
      participant: member.user,
      event: event._id,
      ticketId,
      status: "REGISTERED",
      teamId: team._id,
      teamName: team.name
    });
    await registration.save();

    const ticket = new Ticket({
      ticketId, event: event._id, participant: member.user, qrCode,
      eventType: "HACKATHON", eventName: event.name,
      participantEmail: participant.email,
      participantName: `${participant.firstName} ${participant.lastName}`
    });
    await ticket.save();
    ticketIds.push(ticketId);

    event.registrationCount += 1;

    sendNormalEventTicket(ticket, participant.email, event).catch(err =>
      console.error("Team ticket email failed:", err.message)
    );
  }

  await event.save();
  team.ticketIds = ticketIds;
  team.status = "REGISTERED";
  await team.save();
}

exports.getMyTeams = async (req, res) => {
  try {
    const teams = await Team.find({
      $or: [
        { leader: req.user._id },
        { "members.user": req.user._id }
      ]
    })
      .populate("event", "name eventType status startDate endDate registrationDeadline teamMinSize teamMaxSize")
      .populate("leader", "email firstName lastName")
      .populate("members.user", "email firstName lastName")
      .sort({ createdAt: -1 });

    res.json({ teams });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTeamDetails = async (req, res) => {
  try {
    const { teamId } = req.params;
    const team = await Team.findById(teamId)
      .populate("event", "name eventType status startDate endDate registrationDeadline teamMinSize teamMaxSize")
      .populate("leader", "email firstName lastName")
      .populate("members.user", "email firstName lastName");

    if (!team) return res.status(404).json({ message: "Team not found" });
    res.json({ team });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEventTeams = async (req, res) => {
  try {
    if (req.user.role !== "organizer") {
      return res.status(403).json({ message: "Only organizers can view event teams" });
    }
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const teams = await Team.find({ event: eventId })
      .populate("leader", "email firstName lastName")
      .populate("members.user", "email firstName lastName")
      .sort({ createdAt: -1 });

    res.json({ teams });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getPendingInvites = async (req, res) => {
  try {
    const teams = await Team.find({
      "members.email": req.user.email.toLowerCase(),
      "members.status": "PENDING",
      status: "FORMING"
    })
      .populate("event", "name eventType startDate registrationDeadline")
      .populate("leader", "email firstName lastName");

    const invites = teams.map(team => ({
      teamId: team._id,
      teamName: team.name,
      inviteCode: team.inviteCode,
      event: team.event,
      leader: team.leader,
      maxSize: team.maxSize,
      currentSize: team.members.filter(m => m.status === "ACCEPTED").length
    }));

    res.json({ invites });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.sendTeamMessage = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can chat in teams" });
    }
    const { teamId } = req.params;
    const { text, attachmentUrl } = req.body;
    const trimmedText = (text || "").trim();
    const trimmedAttachment = (attachmentUrl || "").trim();

    if (!trimmedText && !trimmedAttachment) {
      return res.status(400).json({ message: "Message text or attachment URL is required" });
    }

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!isAcceptedTeamMember(team, req.user)) {
      return res.status(403).json({ message: "You are not a member of this team" });
    }

    if (!["COMPLETE", "REGISTERED"].includes(team.status)) {
      return res.status(400).json({ message: "Team chat is enabled after team formation" });
    }

    const message = await TeamMessage.create({
      team: team._id,
      sender: req.user._id,
      text: trimmedText,
      attachmentUrl: trimmedAttachment
    });

    updatePresence(team, req.user._id);
    const typingRow = team.chatTyping.find((t) => t.user && t.user.toString() === req.user._id.toString());
    if (typingRow) {
      typingRow.isTyping = false;
      typingRow.lastTypedAt = new Date();
    }
    await team.save();

    const populated = await TeamMessage.findById(message._id).populate("sender", "firstName lastName email");
    return res.status(201).json({ message: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getTeamMessages = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can view team chat" });
    }
    const { teamId } = req.params;
    const since = req.query.since ? new Date(req.query.since) : null;
    const limit = Math.min(Math.max(parseInt(req.query.limit || "80", 10), 1), 200);

    const team = await Team.findById(teamId).populate("leader", "firstName lastName email");
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!isAcceptedTeamMember(team, req.user)) {
      return res.status(403).json({ message: "You are not a member of this team" });
    }

    const query = { team: team._id };
    if (since && !Number.isNaN(since.getTime())) {
      query.createdAt = { $gt: since };
    }

    const messages = await TeamMessage.find(query)
      .populate("sender", "firstName lastName email")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    updatePresence(team, req.user._id);
    await team.save();

    return res.json({
      messages: messages.reverse(),
      latestTimestamp: messages.length ? messages[0].createdAt : null
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.updateTypingStatus = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can update typing status" });
    }
    const { teamId } = req.params;
    const { isTyping } = req.body;

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!isAcceptedTeamMember(team, req.user)) {
      return res.status(403).json({ message: "You are not a member of this team" });
    }

    const row = team.chatTyping.find((t) => t.user && t.user.toString() === req.user._id.toString());
    if (row) {
      row.isTyping = !!isTyping;
      row.lastTypedAt = new Date();
    } else {
      team.chatTyping.push({ user: req.user._id, isTyping: !!isTyping, lastTypedAt: new Date() });
    }

    updatePresence(team, req.user._id);
    await team.save();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.teamPresenceHeartbeat = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can update presence" });
    }
    const { teamId } = req.params;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!isAcceptedTeamMember(team, req.user)) {
      return res.status(403).json({ message: "You are not a member of this team" });
    }

    updatePresence(team, req.user._id);
    await team.save();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getTeamPresence = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can view presence" });
    }
    const { teamId } = req.params;
    const team = await Team.findById(teamId)
      .populate("leader", "firstName lastName email")
      .populate("chatPresence.user", "firstName lastName email")
      .populate("chatTyping.user", "firstName lastName email")
      .populate("members.user", "firstName lastName email");

    if (!team) return res.status(404).json({ message: "Team not found" });
    if (!isAcceptedTeamMember(team, req.user)) {
      return res.status(403).json({ message: "You are not a member of this team" });
    }

    updatePresence(team, req.user._id);

    const now = Date.now();
    const onlineWindowMs = 60 * 1000;
    const typingWindowMs = 10 * 1000;

    const onlineUsers = (team.chatPresence || [])
      .filter((p) => p.user && p.lastSeenAt && now - new Date(p.lastSeenAt).getTime() <= onlineWindowMs)
      .map((p) => ({
        userId: p.user._id,
        name: `${p.user.firstName || ""} ${p.user.lastName || ""}`.trim() || p.user.email,
        email: p.user.email,
        lastSeenAt: p.lastSeenAt
      }));

    const typingUsers = (team.chatTyping || [])
      .filter((t) => t.user && t.isTyping && t.lastTypedAt && now - new Date(t.lastTypedAt).getTime() <= typingWindowMs)
      .map((t) => ({
        userId: t.user._id,
        name: `${t.user.firstName || ""} ${t.user.lastName || ""}`.trim() || t.user.email,
        email: t.user.email
      }))
      .filter((u) => u.userId.toString() !== req.user._id.toString());

    await team.save();
    return res.json({ onlineUsers, typingUsers });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
