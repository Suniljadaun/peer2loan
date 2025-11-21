const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    cycle_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle', required: true },
    member_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    amount: { type: Number, required: true },
    payment_date: { type: Date, default: Date.now },
    status: { type: String, enum: ['pending', 'paid', 'rejected'], default: 'pending' },
    proof_url: { type: String },
    late_fee: { type: Number, default: 0 },
    remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
