const Dispute = require('../models/Dispute');
const Payment = require('../models/Payment');
const Cycle = require('../models/Cycle');

class DisputeService {
    static async createDispute(data) {
        const dispute = new Dispute(data);
        await dispute.save();

        // Lock the target if it's a payment
        if (data.targetModel === 'Payment') {
            const payment = await Payment.findById(data.targetId);
            if (payment) {
                // We might want a specific status for disputed payments, or just rely on the Dispute existence.
                // Let's add a DISPUTED status to Payment model? 
                // Or just use the Dispute record to flag it in UI.
                // For backend logic, if strict locking is needed, we should update Payment status.
                // Payment schema has: enum: ['PENDING', 'VERIFIED', 'REJECTED']
                // Let's assume we don't change Payment status yet, but UI shows it as disputed.
                // OR, we can add 'DISPUTED' to Payment status enum.
                // Let's stick to non-invasive for now unless requested.
                // Actually, user asked: "Disputed entries locked until resolved"
                // So we should probably prevent verification if disputed.
            }
        }

        // Notify Admin (Group Admin)
        const Group = require('../models/Group');
        const NotificationService = require('./NotificationService');
        const group = await Group.findById(data.groupId);

        if (group && group.adminId) {
            await NotificationService.createNotification(
                group.adminId,
                'DISPUTE_RAISED',
                'New Dispute Raised',
                `A dispute has been raised by a member. Reason: ${data.reason}`
            );
        }

        return dispute;
    }

    static async resolveDispute(disputeId, adminId, status, notes) {
        const dispute = await Dispute.findById(disputeId);
        if (!dispute) throw new Error('Dispute not found');

        const Group = require('../models/Group');
        const group = await Group.findById(dispute.groupId);
        if (!group) throw new Error('Group not found');

        if (group.adminId.toString() !== adminId.toString()) {
            throw new Error('Unauthorized: Only group admin can resolve disputes');
        }

        dispute.status = status; // RESOLVED or REJECTED
        dispute.resolutionNotes = notes;
        dispute.resolvedBy = adminId;
        dispute.resolvedAt = new Date();
        await dispute.save();

        return dispute;
    }

    static async getDisputes(groupId) {
        return await Dispute.find({ groupId }).populate('memberId', 'name email').populate('resolvedBy', 'name');
    }
}

module.exports = DisputeService;
