const mongoose = require('mongoose');

const inviteSchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    email: { type: String },
    phone: { type: String },
    token: { type: String, required: true, unique: true },
    expires_at: { type: Date },
    status: { type: String, enum: ['pending', 'accepted', 'expired'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Invite', inviteSchema);
