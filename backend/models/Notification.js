const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    type: { type: String, enum: ['CYCLE_START', 'PAYMENT_CONFIRMATION', 'LATE_FEE', 'PAYOUT_SCHEDULED', 'PAYOUT_EXECUTED', 'DISPUTE_RAISED'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', NotificationSchema);
