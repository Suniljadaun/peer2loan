// server/models/User.js
const mongoose = require('mongoose');

const payoutAccountSchema = new mongoose.Schema({
    bankName: { type: String },
    accountNumber: { type: String },
    ifsc: { type: String },
    upiId: { type: String }
}, { _id: false });

const emergencyContactSchema = new mongoose.Schema({
    name: { type: String },
    phone: { type: String }
}, { _id: false });

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: false, unique: true, sparse: true },
    phone: { type: String, required: false, index: true },
    // Allow multiple roles (a user can be organizer and member)
    roles: { type: [String], enum: ['organizer', 'member', 'admin'], default: ['member'] },
    passwordHash: { type: String }, // may be empty for phone-only auth
    payoutAccount: { type: payoutAccountSchema, default: {} },
    emergencyContact: { type: emergencyContactSchema, default: {} },
    kycFileUrl: { type: String },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('User', userSchema);
