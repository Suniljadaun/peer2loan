const Group = require('../models/Group');

exports.requireAdmin = async (req, res, next) => {
    try {
        // 1. Check if user is global admin (if you have such a concept)
        if (req.user && req.user.role === 'ADMIN') return next();

        // 2. Check if user is admin of the specific group in context
        // This requires the route to have :groupId or :id parameter
        const groupId = req.params.id || req.params.groupId || req.body.groupId;

        if (groupId) {
            const group = await Group.findById(groupId);
            if (!group) return res.status(404).json({ error: 'Group not found' });

            // Check if the user is the admin of this group
            if (req.user && group.adminId.toString() === req.user._id.toString()) {
                return next();
            }
        }

        return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
    } catch (error) {
        console.error('Role check error:', error);
        res.status(500).json({ error: 'Server error during role check' });
    }
};

exports.requireAuditorOrAdmin = (req, res, next) => {
    if (req.user.role === 'ADMIN' || req.user.role === 'AUDITOR') {
        return next();
    }
    // Also allow group admin? Usually auditors are global or specific. 
    // If we want to allow group admins to see "auditor" level details:
    // For now, let's stick to the explicit roles.
    return res.status(403).json({ error: 'Access denied. Auditor or Admin privileges required.' });
};
