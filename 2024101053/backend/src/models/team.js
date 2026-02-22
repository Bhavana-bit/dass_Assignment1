const mongoose = require("mongoose");
const crypto = require("crypto");

const teamMemberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  email: { type: String, required: true },
  status: { type: String, enum: ["PENDING", "ACCEPTED", "REJECTED"], default: "PENDING" },
  invitedAt: { type: Date, default: Date.now },
  respondedAt: Date
});

const teamSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    name: { type: String, required: true, trim: true },
    leader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    maxSize: { type: Number, required: true, min: 2, max: 10 },
    inviteCode: { type: String, unique: true },
    members: [teamMemberSchema],
    status: {
      type: String,
      enum: ["FORMING", "COMPLETE", "REGISTERED", "CANCELLED"],
      default: "FORMING"
    },
    ticketIds: [String],
    chatTyping: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        isTyping: { type: Boolean, default: false },
        lastTypedAt: { type: Date, default: Date.now }
      }
    ],
    chatPresence: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        lastSeenAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

teamSchema.pre("save", function () {
  if (!this.inviteCode) {
    this.inviteCode = crypto.randomBytes(6).toString("hex").toUpperCase();
  }
});

teamSchema.index({ event: 1, leader: 1 }, { unique: true });

module.exports = mongoose.model("Team", teamSchema);
