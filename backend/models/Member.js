const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MemberSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true }, // Hashed
    role: { type: String, enum: ['ADMIN', 'MEMBER', 'AUDITOR'], default: 'MEMBER' },
    groups: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Group' }],
    bankDetails: {
        accountNumber: String,
        ifsc: String,
        upiId: String
    },
    payoutsReceived: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Payout' }],
    totalContributed: { type: Number, default: 0 }, // Total amount contributed across all groups
    penaltiesTotal: { type: Number, default: 0 }, // Total penalties assessed
    netPosition: { type: Number, default: 0 }, // Total Contributions - Total Payouts - Penalties
    status: { type: String, enum: ['INVITED', 'CONFIRMED', 'ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    joinedAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});


// Hash password before saving
MemberSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }

    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Method to compare passwords
MemberSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Exclude password from JSON responses
MemberSchema.methods.toJSON = function () {
    const obj = this.toObject();
    delete obj.password;
    return obj;
};

MemberSchema.index({ email: 1 });

module.exports = mongoose.model('Member', MemberSchema);
