const mongoose = require('mongoose');

const GroupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  contributionAmount: { type: Number, required: true },
  cycleDurationDays: { type: Number, default: 30 },
  totalCycles: { type: Number, required: true }, // Usually equal to number of members
  startDate: { type: Date },
  status: { type: String, enum: ['PLANNING', 'ACTIVE', 'COMPLETED', 'CLOSED', 'ARCHIVED'], default: 'PLANNING' },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
  currentCycle: { type: Number, default: 0 },
  rules: {
    penaltyRate: { type: Number, default: 0.5 }, // 0.5% daily penalty
    penaltyType: { type: String, enum: ['FIXED', 'PERCENTAGE'], default: 'PERCENTAGE' },
    gracePeriodDays: { type: Number, default: 5 },
    paymentWindowDays: { type: Number, default: 5 }, // Number of days before cycle end to accept payments
    quorum: { type: Number, default: 100 }, // Percentage of total expected amount required to release payout
    payoutOrder: { type: String, enum: ['FIXED', 'RANDOM', 'RULE_BASED'], default: 'FIXED' },
    softLock: { type: Boolean, default: false } // If true, blocks payment if arrears exist
  },
  inviteToken: { type: String, unique: true, sparse: true }, // Unique token for invitation links
  inviteTokenExpiresAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

GroupSchema.index({ adminId: 1 });
GroupSchema.index({ status: 1 });
GroupSchema.index({ inviteToken: 1 });

// Generate invite token
GroupSchema.methods.generateInviteToken = function () {
  this.inviteToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  // Set expiry to 7 days from now
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 7);
  this.inviteTokenExpiresAt = expiry;
  return this.inviteToken;
};

module.exports = mongoose.model('Group', GroupSchema);
