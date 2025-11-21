const mongoose = require('mongoose');

const PayoutSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle', required: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['SCHEDULED', 'INITIATED', 'COMPLETED', 'FAILED'], default: 'SCHEDULED' },
    transactionReference: { type: String },
    transactionReference: { type: String },
    proofUrl: { type: String },
    proofHash: { type: String }, // Hash of the proof file for integrity
    notes: { type: String },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    processedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

PayoutSchema.index({ groupId: 1, cycleId: 1 });

module.exports = mongoose.model('Payout', PayoutSchema);
