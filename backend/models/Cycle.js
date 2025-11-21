const mongoose = require('mongoose');

const CycleSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    cycleNumber: { type: Number, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['UPCOMING', 'ACTIVE', 'READY_FOR_PAYOUT', 'COMPLETED', 'DISPUTED'], default: 'UPCOMING' },
    expectedPotAmount: { type: Number, required: true },
    collectedAmount: { type: Number, default: 0 },
    paidMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }], // Members who have paid for this cycle
    payoutRecipient: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }, // Assigned member for this cycle
    payoutStatus: { type: String, enum: ['PENDING', 'PROCESSING', 'PAID'], default: 'PENDING' },
    readyTimestamp: { type: Date }, // When the pot became ready for payout
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

CycleSchema.index({ groupId: 1, cycleNumber: 1 }, { unique: true });

module.exports = mongoose.model('Cycle', CycleSchema);
