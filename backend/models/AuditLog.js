const mongoose = require('mongoose');

const AuditLogSchema = new mongoose.Schema({
    action: { type: String, required: true }, // e.g., "CREATE_GROUP", "PAYMENT_VERIFIED"
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' }, // Optional, for filtering
    targetId: { type: mongoose.Schema.Types.ObjectId }, // ID of the object being acted upon
    targetModel: { type: String }, // "Group", "Payment", etc.
    changes: { type: mongoose.Schema.Types.Mixed }, // { before: {}, after: {} }
    details: { type: mongoose.Schema.Types.Mixed },
    ipAddress: { type: String },
    timestamp: { type: Date, default: Date.now }
});

// Ensure immutability (at application level, but good to document)
// Mongoose middleware to prevent updates/deletes could be added here if strict enforcement needed.
AuditLogSchema.pre('updateOne', function (next) { next(new Error('Audit logs are immutable')); });
AuditLogSchema.pre('findOneAndUpdate', function (next) { next(new Error('Audit logs are immutable')); });
AuditLogSchema.pre('deleteOne', function (next) { next(new Error('Audit logs are immutable')); });
AuditLogSchema.pre('findOneAndDelete', function (next) { next(new Error('Audit logs are immutable')); });

AuditLogSchema.index({ timestamp: -1 });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
