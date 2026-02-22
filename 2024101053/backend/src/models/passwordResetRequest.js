const mongoose = require('mongoose');

const passwordResetRequestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  email: { type: String, required: true },
  role: { type: String, enum: ['participant','organizer','admin'], required: true },
  reason: { type: String },
  organizerName: { type: String },
  clubName: { type: String },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  adminResponse: { type: String },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('PasswordResetRequest', passwordResetRequestSchema);
