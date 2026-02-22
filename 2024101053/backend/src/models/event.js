const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    eventType: { type: String, enum: ["NORMAL", "MERCH", "HACKATHON"], default: "NORMAL" },
    teamMinSize: { type: Number, default: 2, min: 2 },
    teamMaxSize: { type: Number, default: 4, min: 2 },
    eligibility: { type: String, enum: ["ALL", "IIIT", "NONIIIT"], default: "ALL" },
    registrationDeadline: { type: Date, required: true },
    startDate: Date,
    endDate: Date,
    registrationLimit: { type: Number, default: 100, min: 1 },
    registrationCount: { type: Number, default: 0, min: 0 },
    registrationFee: { type: Number, default: 0, min: 0 },
    merchandiseItems: [
      {
        itemId: String,
        name: { type: String, required: true },
        description: String,
        price: { type: Number, required: true, min: 0 },
        sizes: [String],
        colors: [String],
        imageUrl: String,
        stock: { type: Number, default: 0, min: 0 },
        sold: { type: Number, default: 0, min: 0 },
        purchaseLimitPerParticipant: { type: Number, default: 10, min: 1 }
      }
    ],
    totalMerchandiseRevenue: { type: Number, default: 0, min: 0 },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "ONGOING", "COMPLETED", "CLOSED"], default: "DRAFT" },
    customFields: {
      type: [
        {
          fieldId: String,
          fieldName: String,
          fieldType: { type: String, enum: ["text", "email", "phone", "dropdown", "checkbox", "file"] },
          required: Boolean,
          options: [String],
          locked: { type: Boolean, default: false }
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
