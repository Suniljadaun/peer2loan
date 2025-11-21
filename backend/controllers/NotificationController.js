const NotificationService = require('../services/NotificationService');

exports.getNotifications = async (req, res) => {
    try {
        const notifications = await NotificationService.getNotifications(req.user.id);
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const notification = await NotificationService.markAsRead(req.params.id, req.user.id);
        res.json(notification);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.markAllAsRead = async (req, res) => {
    try {
        await NotificationService.markAllAsRead(req.user.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
