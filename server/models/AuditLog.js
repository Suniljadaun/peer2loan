const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    group_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    cycle_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Cycle' },
    action: { type: String, required: true },
    actor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    details: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
