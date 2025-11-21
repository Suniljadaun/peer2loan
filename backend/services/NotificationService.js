const Notification = require('../models/Notification');
const Member = require('../models/Member');

class NotificationService {
    static async createNotification(recipientId, type, title, message) {
        const notification = new Notification({
            recipientId,
            type,
            title,
            message
        });
        await notification.save();

        // Simulate Email Sending
        const member = await Member.findById(recipientId);
        if (member && member.email) {
            console.log(`[EMAIL SIMULATION] To: ${member.email} | Subject: ${title} | Body: ${message}`);
        }

        return notification;
    }

    static async getNotifications(recipientId) {
        return await Notification.find({ recipientId }).sort({ createdAt: -1 });
    }

    static async markAsRead(notificationId, recipientId) {
        const notification = await Notification.findOne({ _id: notificationId, recipientId });
        if (!notification) throw new Error('Notification not found');

        notification.isRead = true;
        await notification.save();
        return notification;
    }

    static async markAllAsRead(recipientId) {
        await Notification.updateMany({ recipientId, isRead: false }, { isRead: true });
        return { success: true };
    }
}

module.exports = NotificationService;
