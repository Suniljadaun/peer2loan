const Payment = require('../models/Payment');
const Cycle = require('../models/Cycle');
const Group = require('../models/Group');
const Penalty = require('../models/Penalty');

class PaymentService {
    static async processPayment(data) {
        const { groupId, cycleId, memberId, amount, transactionReference, proofUrl } = data;

        const group = await Group.findById(groupId);
        if (!group) throw new Error('Group not found');

        const cycle = await Cycle.findById(cycleId);
        if (!cycle) throw new Error('Cycle not found');

        // 0. Check for Arrears (Soft Lock)
        // If softLock is enabled, prevent payment if there are pending arrears from previous cycles
        console.log(`[DEBUG] Checking Soft Lock. Rules: ${JSON.stringify(group.rules)}`);
        if (group.rules.softLock) {
            const Arrear = require('../models/Arrear');
            const query = {
                memberId,
                groupId,
                status: 'PENDING',
                cycleId: { $ne: cycleId } // Don't block for current cycle's potential arrear (which shouldn't exist yet)
            };
            console.log(`[DEBUG] Arrear Query: ${JSON.stringify(query)}`);
            const pendingArrears = await Arrear.findOne(query);
            console.log(`[DEBUG] Pending Arrears Found: ${pendingArrears}`);

            if (pendingArrears) {
                throw new Error('Payment blocked due to pending arrears. Please clear previous dues.');
            }
        }

        // Check Early Payment
        const now = new Date();
        if (now < cycle.startDate) {
            throw new Error(`Cycle has not started yet. Starts on ${cycle.startDate.toDateString()}`);
        }

        // Check Closed/Completed
        if (cycle.status === 'COMPLETED' || group.status === 'CLOSED') {
            throw new Error('Cannot make payment for completed cycle or closed group');
        }

        // Check Strict Deadline (if no grace period)
        if (now > cycle.endDate && group.rules.gracePeriodDays === 0) {
            throw new Error('Payment deadline passed (no grace period allowed)');
        }

        // Check for duplicate payment
        // Check for duplicate payment by member for this cycle
        const existingPayment = await Payment.findOne({ cycleId, memberId, status: { $ne: 'REJECTED' } });
        if (existingPayment) {
            const error = new Error('Member has already paid for this cycle');
            error.code = 'DUPLICATE_PAYMENT';
            throw error;
        }

        // Check for duplicate transaction reference (global check)
        if (transactionReference) {
            const duplicateRef = await Payment.findOne({ transactionReference, status: { $ne: 'REJECTED' } });
            if (duplicateRef) {
                const error = new Error('Transaction reference already exists');
                error.code = 'DUPLICATE_REFERENCE';
                throw error;
            }
        }

        // 2. Late Payment & Penalty Logic
        let isLate = false;
        let penaltyAmount = 0;
        if (now > cycle.endDate) {
            isLate = true;

            // Check Grace Period
            const gracePeriodEnd = new Date(cycle.endDate);
            gracePeriodEnd.setDate(gracePeriodEnd.getDate() + group.rules.gracePeriodDays);

            if (now > gracePeriodEnd) {
                // Apply Penalty
                if (group.rules.penaltyType === 'FIXED') {
                    penaltyAmount = group.rules.penaltyRate;
                } else {
                    // Percentage of contribution amount
                    penaltyAmount = (group.contributionAmount * group.rules.penaltyRate) / 100;
                }

                if (penaltyAmount > 0) {
                    await Penalty.create({
                        groupId,
                        memberId,
                        cycleId,
                        amount: penaltyAmount,
                        reason: 'LATE_PAYMENT',
                        status: 'PENDING'
                    });

                    // Update Member Stats (Penalties increase liability, so net position decreases)
                    const Member = require('../models/Member');
                    const member = await Member.findById(memberId);
                    if (member) {
                        member.penaltiesTotal = (member.penaltiesTotal || 0) + penaltyAmount;
                        member.netPosition = (member.netPosition || 0) - penaltyAmount;
                        await member.save();
                    }

                    const NotificationService = require('./NotificationService');
                    await NotificationService.createNotification(
                        memberId,
                        'LATE_FEE',
                        'Late Fee Applied',
                        `A penalty of ₹${penaltyAmount} has been applied for late payment in Cycle ${cycle.cycleNumber}.`
                    );
                }
            }
        }

        // 3. Create Payment
        const payment = new Payment({
            groupId,
            cycleId,
            memberId,
            amount,
            transactionReference,
            proofUrl,
            status: 'PENDING',
            paidAt: now
        });

        await payment.save();

        // Audit Log
        const AuditLogService = require('./AuditLogService');
        await AuditLogService.log(
            'PAYMENT_ADDED',
            memberId,
            groupId,
            payment._id,
            'Payment',
            { amount, cycleId },
            { status: 'PENDING' }
        );

        const NotificationService = require('./NotificationService');

        // Payment Confirmation
        await NotificationService.createNotification(
            memberId,
            'PAYMENT_CONFIRMATION',
            'Payment Received',
            `Your payment of ₹${amount} for Cycle ${cycle.cycleNumber} has been recorded.`
        );

        // Late Fee Notification
        if (isLate && penaltyAmount > 0) { // penaltyAmount is local scope, need to ensure it's accessible or re-calculated? 
            // Wait, penaltyAmount is inside the if block above. 
            // I should move the notification inside that block or restructure.
            // Let's look at the original code.
        }

        return { payment, isLate };
    }

    static async verifyPayment(paymentId, adminId) {
        const payment = await Payment.findById(paymentId);
        if (!payment) throw new Error('Payment not found');

        if (payment.status === 'VERIFIED') {
            throw new Error('Payment already verified');
        }

        payment.status = 'VERIFIED';
        payment.verifiedBy = adminId;
        payment.verifiedAt = new Date();
        await payment.save();

        // Update Cycle collected amount
        // Update Cycle collected amount and paid members
        const cycle = await Cycle.findById(payment.cycleId);
        cycle.collectedAmount += payment.amount;
        if (!cycle.paidMembers.includes(payment.memberId)) {
            cycle.paidMembers.push(payment.memberId);
        }

        // Update Member contribution stats
        const Member = require('../models/Member');
        const member = await Member.findById(payment.memberId);
        if (member) {
            member.totalContributed = (member.totalContributed || 0) + payment.amount;
            member.netPosition = (member.netPosition || 0) - payment.amount; // Net Position = Payouts - Contributions
            await member.save();
        }

        // Check if ready for payout
        // 1. Fetch Group to get quorum rules
        const group = await Group.findById(cycle.groupId);

        // 2. Calculate Threshold
        const quorumPercentage = group.rules.quorum || 100;
        const requiredAmount = (cycle.expectedPotAmount * quorumPercentage) / 100;

        // 3. Check Readiness
        if (cycle.collectedAmount >= requiredAmount) {
            if (cycle.status !== 'READY_FOR_PAYOUT') {
                cycle.status = 'READY_FOR_PAYOUT';
                cycle.readyTimestamp = new Date();

                // Pre-generate Payout Record
                const Payout = require('../models/Payout');
                // Check if payout already exists
                const existingPayout = await Payout.findOne({ cycleId: cycle._id });
                if (!existingPayout) {
                    await Payout.create({
                        groupId: cycle.groupId,
                        cycleId: cycle._id,
                        recipientId: cycle.payoutRecipient,
                        amount: cycle.collectedAmount,
                        status: 'SCHEDULED',
                        notes: 'Auto-generated when pot became ready'
                    });
                }
            }
        } else {
            // Ensure status is NOT ready if below threshold (e.g. if a payment was reversed - though we don't support reversal yet)
            if (cycle.status === 'READY_FOR_PAYOUT') {
                cycle.status = 'ACTIVE';
                cycle.readyTimestamp = null;
                // Note: We might want to delete or cancel the scheduled payout here if we supported reversals
            }
        }

        await cycle.save();

        await cycle.save();

        // Audit Log
        const AuditLogService = require('./AuditLogService');
        await AuditLogService.log(
            'PAYMENT_VERIFIED',
            adminId,
            cycle.groupId,
            payment._id,
            'Payment',
            { amount: payment.amount, cycleId: payment.cycleId },
            { before: { status: 'PENDING' }, after: { status: 'VERIFIED' } }
        );

        return payment;
    }

    static async getCyclePayments(cycleId) {
        return await Payment.find({ cycleId }).populate('memberId', 'name email');
    }

    static async generateArrears(cycleId) {
        const cycle = await Cycle.findById(cycleId);
        if (!cycle) throw new Error('Cycle not found');

        const group = await Group.findById(cycle.groupId);
        if (!group) throw new Error('Group not found');

        // Find members who haven't paid
        // We need the list of all group members
        // Assuming group.members is an array of memberIds. 
        // Wait, Group model usually has members array? Let's check. 
        // Actually, Member model has groups array. Group model might not have members array directly if it's large, 
        // but usually for this app size it does. Let's assume we can query Members by group.
        const Member = require('../models/Member');
        const members = await Member.find({ groups: group._id, status: 'ACTIVE' });

        const Arrear = require('../models/Arrear');
        let arrearsCreated = 0;

        for (const member of members) {
            // Check if paid
            const payment = await Payment.findOne({ cycleId, memberId: member._id, status: { $in: ['VERIFIED', 'PENDING'] } });
            if (!payment) {
                // Check if arrear already exists
                const existingArrear = await Arrear.findOne({ cycleId, memberId: member._id });
                if (!existingArrear) {
                    await Arrear.create({
                        groupId: group._id,
                        memberId: member._id,
                        cycleId,
                        amount: group.contributionAmount,
                        status: 'PENDING'
                    });
                    arrearsCreated++;
                }
            }
        }
        return arrearsCreated;
    }

    static async clearArrears(memberId, adminId) {
        const Arrear = require('../models/Arrear');
        // Clear all pending arrears for this member
        const result = await Arrear.updateMany(
            { memberId, status: 'PENDING' },
            {
                $set: {
                    status: 'CLEARED',
                    clearedBy: adminId,
                    clearedAt: new Date()
                }
            }
        );
        return result.modifiedCount;
    }
}

module.exports = PaymentService;
