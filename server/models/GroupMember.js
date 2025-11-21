const mongoose = require('mongoose');

const groupMemberSchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'active', 'removed'], default: 'pending' },
    join_date: { type: Date, default: Date.now },
    total_paid: { type: Number, default: 0 },
    arrears: { type: Number, default: 0 },
    penalties: { type: Number, default: 0 },
    received_payout: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('GroupMember', groupMemberSchema);
