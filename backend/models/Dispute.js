const mongoose = require('mongoose');

const DisputeSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true }, // Who raised it
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true }, // Payment ID or Cycle ID
    targetModel: { type: String, enum: ['Payment', 'Cycle', 'Penalty'], required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['OPEN', 'RESOLVED', 'REJECTED'], default: 'OPEN' },
    resolutionNotes: { type: String },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    resolvedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

DisputeSchema.index({ groupId: 1, status: 1 });

module.exports = mongoose.model('Dispute', DisputeSchema);
