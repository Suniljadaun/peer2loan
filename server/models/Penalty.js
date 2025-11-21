const mongoose = require('mongoose');

const penaltySchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cycle_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle' },
    reason: { type: String },
    amount: { type: Number, required: true },
    applied_on: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Penalty', penaltySchema);
