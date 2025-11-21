const mongoose = require('mongoose');

const ArrearSchema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle', required: true },
    amount: { type: Number, required: true }, // The missed contribution amount
    status: { type: String, enum: ['PENDING', 'CLEARED', 'PAID'], default: 'PENDING' },
    clearedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    clearedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

ArrearSchema.index({ groupId: 1, memberId: 1, cycleId: 1 });

module.exports = mongoose.model('Arrear', ArrearSchema);
