const Cycle = require('../models/Cycle');
const Group = require('../models/Group');
const TurnEngine = require('./TurnEngine');

class CycleService {
    static async generateAllCycles(groupId) {
        const group = await Group.findById(groupId);
        if (!group) throw new Error('Group not found');

        const schedule = TurnEngine.generateSchedule(group.members, group.rules.payoutOrder);
        const cycles = [];
        let currentDate = new Date(group.startDate);

        for (let i = 0; i < group.totalCycles; i++) {
            const endDate = new Date(currentDate);
            endDate.setDate(endDate.getDate() + group.cycleDurationDays);

            cycles.push({
                groupId: group._id,
                cycleNumber: i + 1,
                startDate: new Date(currentDate),
                endDate: new Date(endDate),
                expectedPotAmount: group.contributionAmount * group.members.length,
                payoutRecipient: schedule[i],
                status: i === 0 ? 'ACTIVE' : 'UPCOMING'
            });

            currentDate = endDate;
        }

        return await Cycle.insertMany(cycles);
    }

    static async getNextCycle(groupId) {
        return await Cycle.findOne({ groupId, status: 'UPCOMING' }).sort({ cycleNumber: 1 });
    }

    static async checkAndOpenCycles(groupId) {
        const now = new Date();
        // Find cycles that are UPCOMING but start date has passed
        const cyclesToOpen = await Cycle.find({
            groupId,
            status: 'UPCOMING',
            startDate: { $lte: now }
        });

        for (const cycle of cyclesToOpen) {
            cycle.status = 'ACTIVE';
            await cycle.save();
            await cycle.save();
            // Trigger reminders
            const NotificationService = require('./NotificationService');
            const members = await Group.findById(groupId).select('members');
            for (const memberId of members.members) {
                await NotificationService.createNotification(
                    memberId,
                    'CYCLE_START',
                    `Cycle ${cycle.cycleNumber} Started`,
                    `Cycle ${cycle.cycleNumber} is now active. Please make your contribution.`
                );
            }
            console.log(`Cycle ${cycle.cycleNumber} auto-opened. Notifications sent.`);
        }

        return cyclesToOpen;
    }

    static async openCycle(cycleId) {
        const cycle = await Cycle.findById(cycleId);
        if (!cycle) throw new Error('Cycle not found');

        if (cycle.status !== 'UPCOMING') {
            throw new Error('Cycle is not in UPCOMING state');
        }

        cycle.status = 'ACTIVE';
        cycle.startDate = new Date(); // Update start date to now if manually opened early
        await cycle.save();

        // Trigger reminders
        const NotificationService = require('./NotificationService');
        const group = await Group.findById(cycle.groupId);
        for (const memberId of group.members) {
            await NotificationService.createNotification(
                memberId,
                'CYCLE_START',
                `Cycle ${cycle.cycleNumber} Started`,
                `Cycle ${cycle.cycleNumber} is now active. Please make your contribution.`
            );
        }
        console.log(`Cycle ${cycle.cycleNumber} manually opened. Notifications sent.`);

        return cycle;
    }

    static async completeCycle(cycleId) {
        const cycle = await Cycle.findById(cycleId);
        cycle.status = 'COMPLETED';
        await cycle.save();

        // Check for Arrears (Blocking Logic)
        const Arrear = require('../models/Arrear');
        const pendingArrears = await Arrear.find({ groupId: cycle.groupId, status: 'PENDING' });

        if (pendingArrears.length > 0) {
            console.log(`Blocking next cycle due to ${pendingArrears.length} pending arrears.`);
            // We do NOT activate the next cycle. 
            // The group remains with current cycle COMPLETED and no active cycle.
            // Admin must clear arrears to proceed.
            return;
        }

        // Activate next cycle
        const nextCycle = await this.getNextCycle(cycle.groupId);
        if (nextCycle) {
            // If next cycle start date is in future, keep it UPCOMING, otherwise ACTIVE
            // For now, we follow the previous logic of immediately activating, 
            // but we should respect the schedule if it's strictly date-based.
            // However, usually one cycle follows another immediately.
            nextCycle.status = 'ACTIVE';
            await nextCycle.save();

            // Update Group current cycle
            await Group.findByIdAndUpdate(cycle.groupId, { currentCycle: nextCycle.cycleNumber });
        } else {
            // Group Completed
            const ClosureService = require('./ClosureService');
            await ClosureService.closeGroup(cycle.groupId);
        }
    }

    static async swapTurns(cycleId1, cycleId2) {
        const cycle1 = await Cycle.findById(cycleId1);
        const cycle2 = await Cycle.findById(cycleId2);

        if (!cycle1 || !cycle2) {
            throw new Error('One or both cycles not found');
        }

        if (cycle1.groupId.toString() !== cycle2.groupId.toString()) {
            throw new Error('Cycles must belong to the same group');
        }

        // Swap recipients
        const tempRecipient = cycle1.payoutRecipient;
        cycle1.payoutRecipient = cycle2.payoutRecipient;
        cycle2.payoutRecipient = tempRecipient;

        await cycle1.save();
        await cycle2.save();

        return { cycle1, cycle2 };
    }

    static async reassignTurn(cycleId, newRecipientId, adminId) {
        const cycle = await Cycle.findById(cycleId);
        if (!cycle) throw new Error('Cycle not found');

        const Member = require('../models/Member');
        const newRecipient = await Member.findById(newRecipientId);
        if (!newRecipient) throw new Error('New recipient not found');

        // Validate new recipient is in the group
        // Assuming we can check this via Group membership or just trust admin for now, 
        // but better to check. 
        // For now, basic check:

        const oldRecipientId = cycle.payoutRecipient;
        cycle.payoutRecipient = newRecipientId;
        await cycle.save();

        // Update Scheduled Payout if exists
        const Payout = require('../models/Payout');
        const scheduledPayout = await Payout.findOne({ cycleId, status: 'SCHEDULED' });
        if (scheduledPayout) {
            scheduledPayout.recipientId = newRecipientId;
            await scheduledPayout.save();
        }

        // Audit Log
        const AuditLogService = require('./AuditLogService');
        await AuditLogService.log(
            'TURN_REASSIGNED',
            adminId,
            cycle.groupId,
            cycleId,
            'Cycle',
            { cycleId, newRecipientId },
            { before: { recipientId: oldRecipientId }, after: { recipientId: newRecipientId } }
        );

        return cycle;
    }

    static async getDashboard(cycleId) {
        const cycle = await Cycle.findById(cycleId).populate('payoutRecipient', 'name email');
        if (!cycle) throw new Error('Cycle not found');

        const Group = require('../models/Group');
        const group = await Group.findById(cycle.groupId);

        const Payment = require('../models/Payment');
        const payments = await Payment.find({ cycleId });

        const paidCount = payments.filter(p => p.status === 'VERIFIED').length;
        const pendingCount = group.members.length - paidCount;
        const potAmount = payments.filter(p => p.status === 'VERIFIED').reduce((sum, p) => sum + p.amount, 0);

        // Timeline
        const timeline = payments.map(p => ({
            date: p.paidAt || p.createdAt,
            type: 'PAYMENT',
            description: `Payment received`,
            amount: p.amount
        }));

        // Add Cycle Start event
        timeline.push({
            date: cycle.startDate,
            type: 'CYCLE_START',
            description: `Cycle ${cycle.cycleNumber} Started`,
            amount: 0
        });

        timeline.sort((a, b) => new Date(b.date) - new Date(a.date));

        return {
            cycleNumber: cycle.cycleNumber,
            status: cycle.status,
            startDate: cycle.startDate,
            endDate: cycle.endDate,
            payoutRecipient: cycle.payoutRecipient,
            paidCount,
            pendingCount,
            potAmount,
            targetAmount: cycle.expectedPotAmount,
            timeline
        };
    }

    static async getDashboard(cycleId) {
        const cycle = await Cycle.findById(cycleId).populate('payoutRecipient', 'name email');
        if (!cycle) throw new Error('Cycle not found');

        const Group = require('../models/Group');
        const group = await Group.findById(cycle.groupId);

        const Payment = require('../models/Payment');
        const payments = await Payment.find({ cycleId });

        const paidCount = payments.filter(p => p.status === 'VERIFIED').length;
        const pendingCount = group.members.length - paidCount;
        const potAmount = payments.filter(p => p.status === 'VERIFIED').reduce((sum, p) => sum + p.amount, 0);

        // Timeline
        const timeline = payments.map(p => ({
            date: p.paidAt || p.createdAt,
            type: 'PAYMENT',
            description: `Payment received`, // Could add member name if populated
            amount: p.amount
        }));

        // Add Cycle Start event
        timeline.push({
            date: cycle.startDate,
            type: 'CYCLE_START',
            description: `Cycle ${cycle.cycleNumber} Started`,
            amount: 0
        });

        timeline.sort((a, b) => new Date(b.date) - new Date(a.date));

        return {
            cycleNumber: cycle.cycleNumber,
            status: cycle.status,
            startDate: cycle.startDate,
            endDate: cycle.endDate,
            payoutRecipient: cycle.payoutRecipient,
            paidCount,
            pendingCount,
            potAmount,
            targetAmount: cycle.expectedPotAmount,
            timeline
        };
    }
}

module.exports = CycleService;

