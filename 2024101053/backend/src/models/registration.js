const mongoose = require("mongoose");

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    participant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ticketId: { type: String },
    customFieldResponses: { type: Map, of: String, default: {} },
    status: { type: String, enum: ["REGISTERED", "CANCELLED", "REJECTED"], default: "REGISTERED" },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    teamName: { type: String, default: "" },
    registeredAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

registrationSchema.index(
  { event: 1, participant: 1 },
  { unique: true }
);

module.exports = mongoose.model("Registration", registrationSchema);
