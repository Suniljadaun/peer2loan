const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const Penalty = require('../models/Penalty');
const Group = require('../models/Group');
const Member = require('../models/Member');
const NotificationService = require('./NotificationService');

class PenaltyCheckerService {
    /**
     * Check all active cycles and apply penalties for members who haven't paid
     * after the grace period has ended
     */
    static async checkAndApplyPenalties() {
        console.log('[PenaltyChecker] Starting automatic penalty check...');

        try {
            // Find all active cycles
            const activeCycles = await Cycle.find({ status: 'ACTIVE' })
                .populate('groupId');

            console.log(`[PenaltyChecker] Found ${activeCycles.length} active cycles`);

            for (const cycle of activeCycles) {
                await this.checkCyclePenalties(cycle);
            }

            console.log('[PenaltyChecker] Penalty check completed');
        } catch (error) {
            console.error('[PenaltyChecker] Error during penalty check:', error);
        }
    }

    /**
     * Check penalties for a specific cycle
     */
    static async checkCyclePenalties(cycle) {
        const group = await Group.findById(cycle.groupId);
        if (!group) return;

        const now = new Date();

        // Calculate grace period end date
        const gracePeriodEnd = new Date(cycle.endDate);
        const gracePeriodDays = group.rules.gracePeriodDays !== undefined ? group.rules.gracePeriodDays : 10;
        gracePeriodEnd.setDate(gracePeriodEnd.getDate() + gracePeriodDays);

        // Only check if grace period has ended
        if (now <= gracePeriodEnd) {
            console.log(`[PenaltyChecker] Cycle ${cycle._id}: Grace period not ended yet`);
            return;
        }

        console.log(`[PenaltyChecker] Cycle ${cycle._id}: Checking for unpaid members...`);

        // Get all members in the group
        const allMembers = group.members;

        // Get all payments for this cycle
        const payments = await Payment.find({
            cycleId: cycle._id,
            status: { $in: ['PENDING', 'VERIFIED'] }
        });

        const paidMemberIds = payments.map(p => p.memberId.toString());

        // Find members who haven't paid
        const unpaidMembers = allMembers.filter(
            memberId => !paidMemberIds.includes(memberId.toString())
        );

        console.log(`[PenaltyChecker] Cycle ${cycle._id}: ${unpaidMembers.length} unpaid members found`);

        // Apply penalties for unpaid members
        for (const memberId of unpaidMembers) {
            await this.applyPenaltyForMember(group, cycle, memberId);
        }
    }

    /**
     * Apply penalty for a specific member who hasn't paid
     */
    static async applyPenaltyForMember(group, cycle, memberId) {
        // Check if penalty already exists for this member, cycle, AND current date
        const today = new Date();
        const dateString = today.toISOString().split('T')[0]; // YYYY-MM-DD

        const existingPenalty = await Penalty.findOne({
            groupId: group._id,
            memberId: memberId,
            cycleId: cycle._id,
            reason: { $regex: `Daily Late Penalty: ${dateString}` }
        });

        if (existingPenalty) {
            console.log(`[PenaltyChecker] Daily penalty already exists for member ${memberId} on ${dateString}`);
            return;
        }

        // Calculate penalty amount using the group's configurable penalty rate
        const penaltyRate = group.rules.penaltyRate || 0.5; // Default to 0.5% if not set
        const penaltyAmount = (group.contributionAmount * penaltyRate) / 100;

        // Create penalty
        const penalty = await Penalty.create({
            groupId: group._id,
            memberId: memberId,
            cycleId: cycle._id,
            amount: penaltyAmount,
            reason: `Daily Late Penalty: ${dateString}`,
            status: 'PENDING'
        });

        console.log(`[PenaltyChecker] Created penalty of ₹${penaltyAmount} for member ${memberId}`);

        // Update member's penalty total and net position
        const member = await Member.findById(memberId);
        if (member) {
            member.penaltiesTotal = (member.penaltiesTotal || 0) + penaltyAmount;
            member.netPosition = (member.netPosition || 0) - penaltyAmount;
            await member.save();
        }

        // Send notification to member
        try {
            await NotificationService.createNotification(
                memberId,
                'PENALTY_APPLIED',
                'Late Payment Penalty',
                `A penalty of ₹${penaltyAmount} has been applied for late payment in ${group.name}. Please pay as soon as possible.`
            );
        } catch (notifError) {
            console.error('[PenaltyChecker] Error sending notification:', notifError);
        }

        // Notify admin
        if (group.adminId) {
            try {
                await NotificationService.createNotification(
                    group.adminId,
                    'PENALTY_APPLIED',
                    'Penalty Applied to Member',
                    `A penalty of ₹${penaltyAmount} has been automatically applied to a member for late payment.`
                );
            } catch (notifError) {
                console.error('[PenaltyChecker] Error sending admin notification:', notifError);
            }
        }
    }

    /**
     * Manual trigger to check penalties for a specific cycle
     */
    static async checkCycleById(cycleId) {
        const cycle = await Cycle.findById(cycleId).populate('groupId');
        if (!cycle) {
            throw new Error('Cycle not found');
        }

        await this.checkCyclePenalties(cycle);
        return { message: 'Penalty check completed for cycle' };
    }
}

module.exports = PenaltyCheckerService;
