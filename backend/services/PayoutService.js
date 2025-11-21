const Payout = require('../models/Payout');
const Cycle = require('../models/Cycle');
const Group = require('../models/Group');

class PayoutService {
    static async createPayout(data) {
        const { groupId, cycleId, recipientId, amount, notes } = data;

        // Validate Cycle
        const cycle = await Cycle.findById(cycleId);
        if (!cycle) throw new Error('Cycle not found');

        // Requirement: Disallow payout if pot not ready
        if (cycle.status !== 'READY_FOR_PAYOUT') {
            throw new Error('Cycle is not ready for payout');
        }

        // Requirement: Correct payout recipient selected from schedule
        // Default to scheduled recipient if not explicitly overridden
        let finalRecipientId = recipientId;
        if (!finalRecipientId) {
            finalRecipientId = cycle.payoutRecipient;
        }

        // Requirement: Admin override works
        // If recipientId was passed and is different from cycle.payoutRecipient, it's an override.
        if (recipientId && cycle.payoutRecipient && recipientId.toString() !== cycle.payoutRecipient.toString()) {
            console.log(`Admin overriding payout recipient from ${cycle.payoutRecipient} to ${recipientId}`);
        }

        // Check if payout already exists
        const existingPayout = await Payout.findOne({ cycleId, status: { $ne: 'FAILED' } });
        if (existingPayout) {
            throw new Error('Payout already initiated for this cycle');
        }

        const payout = new Payout({
            groupId,
            cycleId,
            recipientId: finalRecipientId,
            amount,
            notes,
            status: 'INITIATED'
        });

        await payout.save();

        // Requirement: Recipient notified
        const NotificationService = require('./NotificationService');
        await NotificationService.createNotification(
            finalRecipientId,
            'PAYOUT_SCHEDULED',
            'Payout Scheduled',
            `You are scheduled to receive a payout of ₹${amount} for Cycle ${cycle.cycleNumber}.`
        );
        console.log(`Notification: Payout initiated for member ${finalRecipientId}`);

        return payout;
    }

    static async executePayout(payoutId, adminId, transactionReference, proofUrl, proofHash) {
        const payout = await Payout.findById(payoutId);
        if (!payout) throw new Error('Payout not found');

        // Requirement: Prevent duplicate execution (idempotency)
        if (payout.status === 'COMPLETED') {
            // If same transaction ref, treat as success (idempotent retry)
            if (payout.transactionReference === transactionReference) {
                return payout;
            }
            throw new Error('Payout already completed');
        }

        // Requirement: Store payout reference + proof
        payout.status = 'COMPLETED';
        payout.transactionReference = transactionReference;
        payout.proofUrl = proofUrl;
        payout.proofHash = proofHash;
        payout.processedBy = adminId;
        payout.processedAt = new Date();
        await payout.save();

        // Requirement: Update member’s payoutReceived field & net position
        const Member = require('../models/Member');
        const member = await Member.findById(payout.recipientId);
        if (member) {
            member.payoutsReceived.push(payout._id);
            member.netPosition += payout.amount; // Payout increases net position (Net Position = Payouts - Contributions)
            await member.save();
        }

        // Requirement: Cycle status → "completed"
        const CycleService = require('./CycleService');
        await CycleService.completeCycle(payout.cycleId);

        // Requirement: Audit log entry created
        const AuditLogService = require('./AuditLogService');
        await AuditLogService.log(
            'PAYOUT_EXECUTED',
            adminId,
            payout.groupId,
            payout._id,
            'Payout',
            { amount: payout.amount, recipientId: payout.recipientId, transactionReference },
            { before: { status: 'INITIATED' }, after: { status: 'COMPLETED' } }
        );

        const NotificationService = require('./NotificationService');
        await NotificationService.createNotification(
            payout.recipientId,
            'PAYOUT_EXECUTED',
            'Payout Executed',
            `Your payout of ₹${payout.amount} has been processed. Ref: ${transactionReference}`
        );

        return payout;
    }

    static async getPayouts(groupId) {
        return await Payout.find({ groupId }).populate('recipientId', 'name email').populate('cycleId', 'cycleNumber');
    }
}

module.exports = PayoutService;
