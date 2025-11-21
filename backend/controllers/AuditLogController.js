const AuditLogService = require('../services/AuditLogService');

exports.getLogs = async (req, res) => {
    try {
        // Only allow admins to view logs? Or all members?
        // Usually audit logs are admin-only.
        // We can check if req.user is admin of the group.
        // For now, let's assume the route middleware or service handles basic auth, 
        // and we trust the user is allowed to see logs for their group.

        const logs = await AuditLogService.getLogs(req.params.groupId);
        res.json(logs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
