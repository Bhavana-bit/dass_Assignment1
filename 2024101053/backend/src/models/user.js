const mongoose = require('mongoose');

const userschema = new mongoose.Schema(
  {
    // ===== BASIC AUTHENTICATION =====
    email: {
      type: String,
      required: true,
      unique: true
    },
    password: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ['participant', 'organizer', 'admin'],
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    },

    // ===== PARTICIPANT DETAILS (SECTION 6.1) =====
    participanttype: {
      type: String,
      enum: ['IIIT', 'NONIIIT'],
      required: function() {
        return this.role === 'participant';
      }
    },
    firstName: {
      type: String,
      required: function() {
        return this.role === 'participant';
      }
    },
    lastName: {
      type: String,
      required: function() {
        return this.role === 'participant';
      }
    },
    contactNumber: {
      type: String,
      required: function() {
        return this.role === 'participant';
      }
    },
    collegeOrOrgName: {
      type: String,
      required: function() {
        return this.role === 'participant';
      }
    },

    // ===== ORGANIZER DETAILS (SECTION 6.2) =====
    organizerName: {
      type: String,
      required: function() {
        return this.role === 'organizer';
      }
    },
    organizerCategory: {
      type: String,
      required: function() {
        return this.role === 'organizer';
      }
    },
    organizerDescription: {
      type: String,
      required: function() {
        return this.role === 'organizer';
      }
    },
    contactEmail: {
      type: String,
      required: function() {
        return this.role === 'organizer';
      }
    },

    // ===== ORGANIZER PROVISIONING =====
    clubId: {
      type: String,
      ref: 'Club'
    },
    clubName: {
      type: String
    },
    createdByAdmin: {
      type: Boolean,
      default: false
    },

    // ===== PARTICIPANT PREFERENCES =====
    interests: {
      type: [String],
      default: []
    },
    followingOrganizers: {
      type: [String],
      default: []
    },

    // ===== PASSWORD RESET =====
    passwordResetRequired: {
      type: Boolean,
      default: false
    },
    passwordResetToken: {
      type: String,
      default: null
    },
    passwordResetExpires: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('User', userschema);