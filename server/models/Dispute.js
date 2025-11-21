const mongoose = require('mongoose');

const disputeSchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    raised_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cycle_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle' },
    subject: { type: String },
    description: { type: String },
    status: { type: String, enum: ['open', 'in_review', 'resolved', 'rejected'], default: 'open' },
    resolved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolved_on: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Dispute', disputeSchema);
