const Event = require("../models/event");
const Registration = require("../models/registration");
const Ticket = require("../models/ticket");
const MerchandisePurchase = require("../models/merchandisePurchase");
const User = require("../models/user");
const { generateQRCode, generateTicketId } = require("../utils/qrGenerator");
const { sendNormalEventTicket, sendMerchandisePurchaseConfirmation } = require("../utils/emailService");
const jwt = require('jsonwebtoken');

const postToDiscordWebhook = async (webhookUrl, eventData, organizerName) => {
  if (!webhookUrl) return;
  try {
    const embed = {
      title: `New Event: ${eventData.name}`,
      description: eventData.description || 'No description',
      color: 0x667eea,
      fields: [
        { name: 'Organizer', value: organizerName, inline: false },
        { name: 'Start Date', value: new Date(eventData.startDate).toLocaleDateString() || 'TBD', inline: true },
        { name: 'End Date', value: new Date(eventData.endDate).toLocaleDateString() || 'TBD', inline: true },
        { name: 'Registration Deadline', value: new Date(eventData.registrationDeadline).toLocaleDateString() || 'TBD', inline: true },
        { name: 'Fee', value: `Rs.${eventData.registrationFee || 0}`, inline: true },
        { name: 'Registration Limit', value: `${eventData.registrationLimit || 'Unlimited'}`, inline: true }
      ],
      timestamp: new Date()
    };
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] })
    });
  } catch (error) {
    console.error('Discord webhook error:', error);
  }
};

exports.createEvent = async (req, res) => {
  try {
    if (req.user.role !== "organizer") {
      return res.status(403).json({ message: "Only organizers can create events" });
    }
    const { name, description, registrationDeadline, startDate, endDate, registrationLimit, registrationFee, tags, eventType, eligibility, status, customFields, merchandiseItems } = req.body;
    const event = new Event({
      name, description, registrationDeadline, startDate, endDate,
      registrationLimit: registrationLimit || 100,
      registrationFee: registrationFee || 0,
      tags: tags || [],
      eventType: eventType || "NORMAL",
      eligibility: eligibility || "ALL",
      status: status || "DRAFT",
      organizer: req.user._id,
      customFields: customFields || [],
      merchandiseItems: eventType === 'MERCH' ? merchandiseItems || [] : []
    });
    await event.save();
    if (status === "PUBLISHED") {
      const organizer = await User.findById(req.user._id);
      await postToDiscordWebhook(organizer.discordWebhook, event, organizer.organizerName || organizer.email);
    }
    res.status(201).json({ message: "Event created successfully", event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateEvent = async (req, res) => {
  try {
    if (req.user.role !== "organizer") {
      return res.status(403).json({ message: "Only organizers can update events" });
    }
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You do not have access to this event' });
    }

    if (event.status === "DRAFT") {
      const { name, description, registrationDeadline, startDate, endDate, registrationLimit, registrationFee, tags, eventType, eligibility, status, customFields, merchandiseItems } = req.body;
      const wasPublishing = status === "PUBLISHED" && event.status === "DRAFT";
      if (name !== undefined) event.name = name;
      if (description !== undefined) event.description = description;
      if (registrationDeadline !== undefined) event.registrationDeadline = registrationDeadline;
      if (startDate !== undefined) event.startDate = startDate;
      if (endDate !== undefined) event.endDate = endDate;
      if (registrationLimit !== undefined) event.registrationLimit = registrationLimit;
      if (registrationFee !== undefined) event.registrationFee = registrationFee;
      if (tags !== undefined) event.tags = tags;
      if (eventType !== undefined) event.eventType = eventType;
      if (eligibility !== undefined) event.eligibility = eligibility;
      if (customFields !== undefined) event.customFields = customFields;
      if (eventType === "MERCH" && Array.isArray(merchandiseItems)) {
        event.merchandiseItems = merchandiseItems;
      }
      if (status && ["DRAFT", "PUBLISHED"].includes(status)) {
        event.status = status;
      }
      await event.save();
      if (wasPublishing) {
        const organizer = await User.findById(req.user._id);
        await postToDiscordWebhook(organizer.discordWebhook, event, organizer.organizerName || organizer.email);
      }
    } else if (event.status === "PUBLISHED") {
      const { description, registrationDeadline, registrationLimit, status } = req.body;
      if (description !== undefined) event.description = description;
      if (registrationDeadline) {
        const newDeadline = new Date(registrationDeadline);
        if (newDeadline > event.registrationDeadline) {
          event.registrationDeadline = newDeadline;
        }
      }
      if (registrationLimit && registrationLimit >= event.registrationCount) {
        event.registrationLimit = registrationLimit;
      }
      if (status === "CLOSED") {
        event.status = "CLOSED";
      } else if (status === "ONGOING") {
        event.status = "ONGOING";
      }
      await event.save();
    } else if (["ONGOING", "COMPLETED"].includes(event.status)) {
      const { status } = req.body;
      if (status && ["COMPLETED", "CLOSED"].includes(status)) {
        event.status = status;
      } else {
        return res.status(400).json({ message: 'Can only mark as COMPLETED or CLOSED' });
      }
      await event.save();
    }
    res.json({ message: 'Event updated successfully', event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEventDetails = async (req, res) => {
  try {
    const eventId = req.params.eventId;
    const event = await Event.findById(eventId).populate("organizer", "email organizerName organizerCategory organizerDescription contactEmail");
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }
    const now = new Date();
    const deadlinePassed = now > event.registrationDeadline;
    const limitReached = event.registrationCount >= event.registrationLimit;

    let isRegistered = false;
    try {
      const auth = req.headers.authorization;
      if (auth && auth.startsWith('Bearer ')) {
        const token = auth.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const reg = await Registration.findOne({ event: eventId, participant: decoded.userId });
        isRegistered = !!reg;
      }
    } catch (e) { /* not authenticated */ }

    res.json({
      event,
      deadlinePassed,
      limitReached,
      isRegistered,
      spotsAvailable: Math.max(0, event.registrationLimit - event.registrationCount),
      merchandise: event.eventType === "MERCH" ? event.merchandiseItems : []
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAllEvents = async (req, res) => {
  try {
    let user = null;
    try {
      const auth = req.headers.authorization;
      if (auth && auth.startsWith('Bearer ')) {
        const token = auth.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        user = await User.findById(decoded.userId).lean();
      }
    } catch (e) { user = null; }

    let events = await Event.find({ status: { $in: ["PUBLISHED", "ONGOING"] } })
      .populate("organizer", "email organizerName organizerCategory")
      .lean();

    // Compute trending (Top 5 by registration count in last 24h)
    const now = new Date();
    const trending = [...events]
      .filter(e => {
        const hoursOld = (now - new Date(e.createdAt)) / (1000 * 60 * 60);
        return hoursOld <= 24;
      })
      .sort((a, b) => (b.registrationCount || 0) - (a.registrationCount || 0))
      .slice(0, 5);

    if (user && (Array.isArray(user.interests) || Array.isArray(user.followingOrganizers))) {
      const interests = Array.isArray(user.interests) ? user.interests.map(i => i.toString().toLowerCase()) : [];
      const following = Array.isArray(user.followingOrganizers) ? user.followingOrganizers.map(f => f.toString()) : [];
      events.forEach(ev => {
        let score = 0;
        if (ev.organizer && following.includes(ev.organizer._id?.toString())) score += 2;
        if (Array.isArray(ev.tags) && ev.tags.length > 0) {
          ev.tags.forEach(tag => {
            if (interests.includes((tag || '').toString().toLowerCase())) score += 1;
          });
        }
        ev._score = score;
      });
      events.sort((a, b) => {
        if ((b._score || 0) !== (a._score || 0)) return (b._score || 0) - (a._score || 0);
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    } else {
      events.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({ events, trending });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.registerForEvent = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can register for events" });
    }
    const userId = req.user._id;
    const eventId = req.params.eventId;
    const { customFieldResponses } = req.body || {};

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (new Date() > event.registrationDeadline) return res.status(400).json({ message: "Registration deadline has passed" });
    if (event.registrationCount >= event.registrationLimit) return res.status(400).json({ message: "Event registration limit reached" });

    // Check eligibility
    if (event.eligibility !== 'ALL') {
      if (req.user.participanttype !== event.eligibility) {
        return res.status(403).json({ message: `This event is only for ${event.eligibility} participants` });
      }
    }

    const alreadyRegistered = await Registration.findOne({ participant: userId, event: eventId });
    if (alreadyRegistered) return res.status(400).json({ message: "You are already registered for this event" });

    const responses = customFieldResponses && typeof customFieldResponses === 'object' ? customFieldResponses : {};
    if (event.customFields && event.customFields.length > 0) {
      for (const field of event.customFields) {
        if (field.required && !responses[field.fieldId]) {
          return res.status(400).json({ message: `Required field: ${field.fieldName}` });
        }
      }
    }

    const participant = await User.findById(userId);
    const ticketId = generateTicketId(eventId, userId);
    const qrCode = generateQRCode(ticketId, participant.email, event.name);

    const registration = new Registration({
      participant: userId,
      event: eventId,
      ticketId,
      customFieldResponses: responses,
      status: "REGISTERED"
    });
    await registration.save();

    const ticket = new Ticket({
      ticketId, event: eventId, participant: userId, qrCode,
      eventType: "NORMAL", eventName: event.name,
      participantEmail: participant.email,
      participantName: `${participant.firstName} ${participant.lastName}`
    });
    await ticket.save();

    event.registrationCount += 1;

    // Lock custom fields after first registration
    if (event.registrationCount === 1 && event.customFields && event.customFields.length > 0) {
      event.customFields = event.customFields.map(f => ({ ...f.toObject ? f.toObject() : f, locked: true }));
    }
    await event.save();

    sendNormalEventTicket(ticket, participant.email, event).catch(err =>
      console.error('Email sending failed but registration succeeded:', err.message)
    );

    res.status(201).json({
      message: "Successfully registered for event",
      ticket: { ticketId: ticket.ticketId, qrCode: ticket.qrCode, eventName: event.name }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.purchaseMerchandise = async (req, res) => {
  try {
    if (req.user.role !== "participant") {
      return res.status(403).json({ message: "Only participants can purchase" });
    }
    const userId = req.user._id;
    const eventId = req.params.eventId;
    const { itemName, size, color, quantity, paymentProof } = req.body;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (event.eventType !== 'MERCH') return res.status(400).json({ message: "This is not a merchandise event" });

    if (new Date() > event.registrationDeadline) {
      return res.status(400).json({ message: "Purchase deadline has passed" });
    }

    const merchItem = event.merchandiseItems.find(item => item.name === itemName);
    if (!merchItem) return res.status(404).json({ message: "Merchandise item not found" });
    if (merchItem.stock < quantity) {
      return res.status(400).json({ message: `Insufficient stock. Available: ${merchItem.stock}` });
    }

    if (!paymentProof) {
      return res.status(400).json({ message: "Payment proof image is required. Please upload a screenshot of your payment." });
    }

    const limit = merchItem.purchaseLimitPerParticipant ?? 10;
    const existingPurchases = await MerchandisePurchase.aggregate([
      { $match: { event: event._id, participant: userId, 'merchandiseItem.name': itemName, status: { $nin: ['CANCELLED', 'REJECTED'] } } },
      { $group: { _id: null, total: { $sum: '$merchandiseItem.quantity' } } }
    ]);
    const alreadyBought = existingPurchases[0]?.total || 0;
    if (alreadyBought + quantity > limit) {
      return res.status(400).json({ message: `Purchase limit is ${limit}. You have already purchased ${alreadyBought}.` });
    }

    const participant = await User.findById(userId);
    if (!participant) return res.status(404).json({ message: "Participant not found" });

    const receiptId = `MERCH-${eventId.toString().slice(-6)}-${userId.toString().slice(-6)}-${Date.now().toString(36)}`.toUpperCase();

    const purchase = new MerchandisePurchase({
      event: eventId, participant: userId,
      merchandiseItem: { name: itemName, size, color, quantity, unitPrice: merchItem.price, totalPrice: merchItem.price * quantity },
      receiptId, status: 'PENDING_APPROVAL',
      paymentProofData: paymentProof
    });
    await purchase.save();

    res.status(201).json({
      message: "Order placed! Your payment proof has been submitted for organizer approval.",
      purchase: {
        _id: purchase._id, receiptId: purchase.receiptId, eventName: event.name,
        merchandiseItem: itemName, size, color, quantity,
        totalPrice: merchItem.price * quantity, status: 'PENDING_APPROVAL'
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMerchandisePurchaseHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const purchases = await MerchandisePurchase.find({ participant: userId })
      .populate("event", "name description startDate endDate")
      .sort({ purchasedAt: -1 });
    res.json({ message: "Merchandise purchase history retrieved", purchases });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMerchandiseEventDetails = async (req, res) => {
  try {
    const eventId = req.params.eventId;
    const event = await Event.findById(eventId)
      .populate("organizer", "email organizerName organizerDescription contactEmail");
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (event.eventType !== 'MERCH') return res.status(400).json({ message: "This is not a merchandise event" });
    res.json({ message: "Merchandise event details retrieved", event });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateMerchandisePurchaseStatus = async (req, res) => {
  try {
    if (req.user.role !== "organizer") {
      return res.status(403).json({ message: "Only organizers can update purchase status" });
    }
    const { purchaseId } = req.params;
    const { status, rejectionReason } = req.body;
    const purchase = await MerchandisePurchase.findById(purchaseId).populate('participant', 'email firstName lastName');
    if (!purchase) return res.status(404).json({ message: "Purchase not found" });
    const event = await Event.findById(purchase.event);
    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    if (status === 'APPROVED' && purchase.status === 'PENDING_APPROVAL') {
      const merchItem = event.merchandiseItems.find(i => i.name === purchase.merchandiseItem.name);
      if (!merchItem || merchItem.stock < purchase.merchandiseItem.quantity) {
        return res.status(400).json({ message: "Insufficient stock to approve this order" });
      }

      merchItem.stock -= purchase.merchandiseItem.quantity;
      merchItem.sold += purchase.merchandiseItem.quantity;
      event.totalMerchandiseRevenue += purchase.merchandiseItem.totalPrice;
      event.registrationCount += 1;
      await event.save();

      const ticketId = generateTicketId(event._id, purchase.participant._id);
      const qrCode = generateQRCode(ticketId, purchase.participant.email, event.name);

      purchase.status = 'APPROVED';
      purchase.qrCode = qrCode;
      purchase.approvedAt = new Date();
      purchase.approvedBy = req.user._id;
      await purchase.save();

      const ticket = new Ticket({
        ticketId, event: event._id, participant: purchase.participant._id, qrCode,
        eventType: "MERCH", eventName: event.name,
        participantEmail: purchase.participant.email,
        participantName: `${purchase.participant.firstName} ${purchase.participant.lastName}`,
        merchandiseDetails: {
          itemName: purchase.merchandiseItem.name,
          size: purchase.merchandiseItem.size,
          color: purchase.merchandiseItem.color,
          quantity: purchase.merchandiseItem.quantity,
          unitPrice: purchase.merchandiseItem.unitPrice,
          totalPrice: purchase.merchandiseItem.totalPrice,
          receiptId: purchase.receiptId
        }
      });
      await ticket.save();

      sendMerchandisePurchaseConfirmation(purchase, purchase.participant.email, event, ticket).catch(err =>
        console.error('Email sending failed:', err.message)
      );

      return res.json({ message: "Order approved! QR ticket generated and email sent.", purchase, ticket: { ticketId, qrCode } });

    } else if (status === 'REJECTED' && purchase.status === 'PENDING_APPROVAL') {
      purchase.status = 'REJECTED';
      purchase.rejectionReason = rejectionReason || 'Payment proof not valid';
      await purchase.save();
      return res.json({ message: "Order rejected", purchase });
    } else {
      purchase.status = status;
      await purchase.save();
      return res.json({ message: "Status updated", purchase });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getOrganizerMerchandiseOrders = async (req, res) => {
  try {
    if (req.user.role !== "organizer") {
      return res.status(403).json({ message: "Only organizers can view this" });
    }
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }
    const orders = await MerchandisePurchase.find({ event: eventId })
      .populate('participant', 'email firstName lastName')
      .sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getParticipationHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const tickets = await Ticket.find({ participant: userId })
      .populate({
        path: "event",
        select: "name description startDate endDate status eventType organizer",
        populate: { path: "organizer", select: "organizerName email" }
      })
      .sort({ registrationDate: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTicketDetails = async (req, res) => {
  try {
    const ticketId = req.params.ticketId;
    const ticket = await Ticket.findOne({ ticketId })
      .populate("event", "name description startDate endDate status eventType organizer")
      .populate("participant", "email firstName lastName");
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getOrganizerEvents = async (req, res) => {
  try {
    const { organizerId } = req.params;
    const now = new Date();
    const upcomingEvents = await Event.find({
      organizer: organizerId,
      status: { $in: ["PUBLISHED", "ONGOING"] },
      startDate: { $gte: now }
    }).sort({ startDate: 1 }).lean();
    const pastEvents = await Event.find({
      organizer: organizerId,
      $or: [
        { status: { $in: ["COMPLETED", "CLOSED"] } },
        { startDate: { $lt: now } }
      ]
    }).sort({ startDate: -1 }).lean();
    res.json({ upcomingEvents, pastEvents });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getOrganizerAllEvents = async (req, res) => {
  try {
    if (req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can view this' });
    }
    const events = await Event.find({ organizer: req.user._id })
      .select('_id name eventType status startDate endDate registrationCount registrationLimit registrationFee tags description')
      .sort({ createdAt: -1 });

    const now = new Date();
    for (const event of events) {
      if (event.status === 'PUBLISHED' && event.startDate && new Date(event.startDate) <= now) {
        const endDate = event.endDate ? new Date(event.endDate) : null;
        if (!endDate || endDate >= now) {
          event.status = 'ONGOING';
          await event.save();
        }
      }
      if (event.status === 'ONGOING' && event.endDate && new Date(event.endDate) < now) {
        event.status = 'COMPLETED';
        await event.save();
      }
    }

    const updatedEvents = await Event.find({ organizer: req.user._id })
      .select('_id name eventType status startDate endDate registrationCount registrationLimit registrationFee tags description')
      .sort({ createdAt: -1 });

    res.json({ events: updatedEvents });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEventAnalytics = async (req, res) => {
  try {
    if (req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can view this' });
    }
    const events = await Event.find({ organizer: req.user._id, status: { $in: ['COMPLETED', 'CLOSED'] } });
    let totalRegistrations = 0, totalRevenue = 0, totalAttendance = 0, totalSales = 0;
    for (const event of events) {
      totalRegistrations += event.registrationCount || 0;
      totalRevenue += (event.registrationFee * (event.registrationCount || 0));
      if (event.eventType === 'MERCH' && event.merchandiseItems?.length) {
        const sold = event.merchandiseItems.reduce((s, i) => s + (i.sold || 0), 0);
        totalSales += sold;
        totalRevenue += event.totalMerchandiseRevenue || 0;
      }
    }
    totalAttendance = Math.round(totalRegistrations * 0.8);
    res.json({ analytics: { totalRegistrations, totalRevenue, totalAttendance, totalSales, eventsClosed: events.length } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getOrganizerEventDetails = async (req, res) => {
  try {
    if (req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can view this' });
    }
    const { eventId } = req.params;
    const event = await Event.findById(eventId).populate('organizer', 'email organizerName');
    if (!event || event.organizer._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You do not have access to this event' });
    }
    const registrations = await Registration.find({ event: eventId })
      .populate('participant', 'email firstName lastName contactNumber')
      .lean();
    const tickets = await Ticket.find({ event: eventId }).countDocuments();
    const totalRegistrations = event.registrationCount || 0;
    const registrationRevenue = (event.registrationFee || 0) * totalRegistrations;
    const merchandiseRevenue = event.eventType === 'MERCH' ? (event.totalMerchandiseRevenue || 0) : 0;
    const totalRevenue = registrationRevenue + merchandiseRevenue;
    const estimatedAttendance = Math.round(totalRegistrations * 0.8);
    const teamCompletion = totalRegistrations > 0 ? Math.round((totalRegistrations / event.registrationLimit) * 100) : 0;

    res.json({
      event: {
        _id: event._id, name: event.name, description: event.description,
        type: event.eventType, status: event.status, startDate: event.startDate,
        endDate: event.endDate, registrationDeadline: event.registrationDeadline,
        eligibility: event.eligibility, registrationFee: event.registrationFee,
        registrationLimit: event.registrationLimit, registrationCount: event.registrationCount,
        tags: event.tags, customFields: event.customFields, merchandiseItems: event.merchandiseItems
      },
      analytics: {
        totalRegistrations, registrationRevenue, merchandiseRevenue, totalRevenue,
        estimatedAttendance, teamCompletion, ticketsSold: tickets,
        merchandiseSold: event.eventType === 'MERCH' && event.merchandiseItems
          ? event.merchandiseItems.reduce((s, i) => s + (i.sold || 0), 0) : 0
      },
      participants: registrations.map(reg => ({
        _id: reg.participant._id,
        name: `${reg.participant.firstName} ${reg.participant.lastName}`,
        email: reg.participant.email,
        registeredAt: reg.registeredAt,
        ticketId: reg.ticketId || '',
        payment: 'Completed',
        team: null,
        attended: false
      }))
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEventParticipants = async (req, res) => {
  try {
    if (req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only organizers can view this' });
    }
    const { eventId } = req.params;
    const event = await Event.findById(eventId).select('organizer');
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You do not have access to this event' });
    }
    const registrations = await Registration.find({ event: eventId })
      .populate('participant', 'email firstName lastName contactNumber')
      .lean();
    const participants = registrations.map(reg => ({
      name: `${reg.participant.firstName} ${reg.participant.lastName}`,
      email: reg.participant.email,
      registrationDate: reg.registeredAt ? reg.registeredAt.toISOString().split('T')[0] : '',
      payment: 'Completed',
      team: 'N/A',
      attendance: 'Pending'
    }));
    res.json({ participants });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
