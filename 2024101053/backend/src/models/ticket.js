const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    // ===== NORMAL EVENT TICKET (7.1) =====
    ticketId: {
      type: String,
      unique: true,
      required: true
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    qrCode: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ["ACTIVE", "USED", "CANCELLED"],
      default: "ACTIVE"
    },
    eventType: {
      type: String,
      enum: ["NORMAL", "MERCH", "HACKATHON"],
      default: "NORMAL"
    },
    eventName: String,
    participantEmail: String,
    participantName: String,

    // ===== MERCHANDISE SPECIFIC (7.2) =====
    merchandiseDetails: {
      itemName: String,
      size: String,
      color: String,
      quantity: Number,
      unitPrice: Number,
      totalPrice: Number,
      receiptId: String
    },

    registrationDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Ticket", ticketSchema);
