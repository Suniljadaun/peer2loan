const AuditLog = require('../models/AuditLog');

class AuditLogService {
    static async log(action, actorId, groupId, targetId, targetModel, details = {}, changes = null, ipAddress = null) {
        try {
            const logEntry = new AuditLog({
                action,
                actorId,
                groupId,
                targetId,
                targetModel,
                details,
                changes,
                ipAddress
            });
            await logEntry.save();
            console.log(`[AUDIT] ${action} by ${actorId} on ${targetModel}:${targetId}`);
        } catch (error) {
            console.error('Failed to create audit log:', error);
            // We generally don't want to fail the main transaction if logging fails, 
            // but for high security apps we might. Here we just log the error.
        }
    }

    static async getLogs(groupId, limit = 50) {
        const query = {};
        if (groupId) query.groupId = groupId;

        return await AuditLog.find(query)
            .sort({ timestamp: -1 })
            .limit(limit)
            .populate('actorId', 'name email');
    }
}

module.exports = AuditLogService;
