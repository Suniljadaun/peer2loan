const mongoose = require('mongoose');

const PenaltySchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle' },
    amount: { type: Number, required: true },
    reason: { type: String, required: true }, // e.g., "LATE_PAYMENT"
    status: { type: String, enum: ['PENDING', 'PAID', 'WAIVED'], default: 'PENDING' },
    createdAt: { type: Date, default: Date.now },
    paidAt: { type: Date }
});

PenaltySchema.index({ groupId: 1, memberId: 1 });

module.exports = mongoose.model('Penalty', PenaltySchema);
