const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED', 'DISPUTED'], default: 'PENDING' },
    transactionReference: { type: String }, // UPI Ref / Bank Ref
    proofUrl: { type: String }, // Path to uploaded file
    paidAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }, // Admin who verified
    verifiedAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

PaymentSchema.index({ groupId: 1, cycleId: 1, memberId: 1 });

module.exports = mongoose.model('Payment', PaymentSchema);
