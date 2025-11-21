const mongoose = require('mongoose');

const payoutSchema = new mongoose.Schema({
    cycle_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle', required: true },
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    recipient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    payout_date: { type: Date },
    proof_url: { type: String },
    status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Payout', payoutSchema);
