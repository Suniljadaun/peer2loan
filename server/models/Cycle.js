const mongoose = require('mongoose');

const cycleSchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    month: { type: String, required: true }, // YYYY-MM
    status: { type: String, enum: ['pending', 'in_progress', 'completed', 'closed'], default: 'pending' },
    payout_recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    pot_total: { type: Number, default: 0 },
    start_date: { type: Date },
    end_date: { type: Date },
    completed_at: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Cycle', cycleSchema);
