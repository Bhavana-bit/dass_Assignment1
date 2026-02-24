const mongoose = require('mongoose');

const merchandisePurchaseSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    participant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    merchandiseItem: {
      name: { type: String, required: true },
      size: String,
      color: String,
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      totalPrice: { type: Number, required: true, min: 0 }
    },
    status: {
      type: String,
      enum: ['PENDING_APPROVAL', 'SUCCESSFUL', 'REJECTED', 'PAID', 'DELIVERED', 'CANCELLED'],
      default: 'PENDING_APPROVAL'
    },
    receiptId: { type: String, unique: true, required: true },
    qrCode: String,
    paymentProofUrl: { type: String },
    paymentProofData: { type: String },
    rejectionReason: String,
    approvedAt: Date,
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paymentDetails: {
      method: String,
      paidAt: Date,
      transactionId: String
    },
    deliveryDetails: {
      deliveredAt: Date,
      deliveredBy: String,
      notes: String
    },
    purchasedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model('MerchandisePurchase', merchandisePurchaseSchema);
