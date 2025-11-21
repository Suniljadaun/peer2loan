const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const Payout = require('../models/Payout');
const Penalty = require('../models/Penalty');
const Group = require('../models/Group');

class LedgerService {
    static async getGroupLedger(groupId) {
        const group = await Group.findById(groupId);
        if (!group) throw new Error('Group not found');

        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        const payments = await Payment.find({ groupId }).populate('memberId', 'name');
        const payouts = await Payout.find({ groupId }).populate('recipientId', 'name');
        const penalties = await Penalty.find({ groupId }).populate('memberId', 'name');

        // Calculate Month-wise Pots & Variance
        const ledger = cycles.map(cycle => {
            const cyclePayments = payments.filter(p => p.cycleId.toString() === cycle._id.toString() && p.status === 'VERIFIED');
            const cyclePayout = payouts.find(p => p.cycleId.toString() === cycle._id.toString() && p.status === 'COMPLETED');
            const cyclePenalties = penalties.filter(p => p.cycleId && p.cycleId.toString() === cycle._id.toString());

            const collected = cyclePayments.reduce((sum, p) => sum + p.amount, 0);
            const paidOut = cyclePayout ? cyclePayout.amount : 0;
            const penaltyTotal = cyclePenalties.reduce((sum, p) => sum + p.amount, 0);

            // Variance: Expected Pot vs (Collected + Penalties - Payouts?)
            // Actually, Variance is usually Expected vs Collected.
            // If collected < expected, variance is negative.
            // The prompt says "Variance zero unless penalty conditions".
            // This implies if everyone pays, variance is 0. If someone misses and gets penalty, variance might exist?
            // Or maybe Variance = (Collected + Penalties) - Expected?
            // Let's define Variance = Collected - Expected.
            const variance = collected - cycle.expectedPotAmount;

            return {
                cycleNumber: cycle.cycleNumber,
                status: cycle.status,
                startDate: cycle.startDate,
                endDate: cycle.endDate,
                expectedPot: cycle.expectedPotAmount,
                collectedAmount: collected,
                payoutAmount: paidOut,
                payoutRecipient: cycle.payoutRecipient, // ID
                payoutDate: cyclePayout ? cyclePayout.processedAt : null,
                variance: variance,
                penalties: penaltyTotal
            };
        });

        // Cashflow Timeline
        // Merge all events (Payments, Payouts) into a single timeline
        const timeline = [];
        payments.forEach(p => {
            if (p.status === 'VERIFIED') {
                timeline.push({
                    date: p.paidAt,
                    type: 'CONTRIBUTION',
                    amount: p.amount,
                    description: `Contribution from ${p.memberId.name}`,
                    balanceEffect: 1 // Positive
                });
            }
        });
        payouts.forEach(p => {
            if (p.status === 'COMPLETED') {
                timeline.push({
                    date: p.processedAt,
                    type: 'PAYOUT',
                    amount: p.amount,
                    description: `Payout to ${p.recipientId ? p.recipientId.name : 'Member'}`,
                    balanceEffect: -1 // Negative
                });
            }
        });

        timeline.sort((a, b) => new Date(b.date) - new Date(a.date)); // Newest first

        // Calculate Group Balance
        const totalCollected = payments.filter(p => p.status === 'VERIFIED').reduce((sum, p) => sum + p.amount, 0);
        const totalPenalties = penalties.reduce((sum, p) => sum + p.amount, 0);
        const totalPayouts = payouts.filter(p => p.status === 'COMPLETED').reduce((sum, p) => sum + p.amount, 0);
        const groupBalance = totalCollected + totalPenalties - totalPayouts;

        return {
            groupName: group.name,
            groupBalance,
            ledger, // Cycle-wise summary
            timeline // Chronological cashflow
        };
    }

    static async getMemberLedger(memberId) {
        const Member = require('../models/Member');
        const Arrear = require('../models/Arrear');

        const member = await Member.findById(memberId);
        if (!member) throw new Error('Member not found');

        const payments = await Payment.find({ memberId }).sort({ paidAt: -1 });
        const payouts = await Payout.find({ recipientId: memberId }).sort({ processedAt: -1 });
        const penalties = await Penalty.find({ memberId }).sort({ createdAt: -1 });
        const arrears = await Arrear.find({ memberId, status: 'PENDING' });

        const totalContributed = payments.filter(p => p.status === 'VERIFIED').reduce((sum, p) => sum + p.amount, 0);
        const totalPayoutsReceived = payouts.filter(p => p.status === 'COMPLETED').reduce((sum, p) => sum + p.amount, 0);
        const penaltiesTotal = penalties.reduce((sum, p) => sum + p.amount, 0);
        const arrearsBalance = arrears.reduce((sum, a) => sum + a.amount, 0);

        // Net Position = Payouts - Contributions - Penalties
        // Positive value means profit/gain (received more than contributed)
        // Negative value means net investment (contributed more than received)
        // Penalties reduce your net position as they are "lost" money or fees.
        const netPosition = totalPayoutsReceived - totalContributed - penaltiesTotal;

        // Compile History
        const history = [];
        payments.forEach(p => history.push({
            date: p.paidAt || p.createdAt,
            type: 'PAYMENT',
            amount: p.amount,
            status: p.status,
            description: `Payment for Cycle` // Could fetch cycle number if needed
        }));
        payouts.forEach(p => history.push({
            date: p.processedAt || p.createdAt,
            type: 'PAYOUT',
            amount: p.amount,
            status: p.status,
            description: `Payout Received`
        }));
        penalties.forEach(p => history.push({
            date: p.createdAt,
            type: 'PENALTY',
            amount: p.amount,
            status: 'APPLIED',
            description: `Penalty: ${p.reason}`
        }));

        history.sort((a, b) => new Date(b.date) - new Date(a.date));

        return {
            memberId: member._id,
            name: member.name,
            totalContributed,
            totalPayoutsReceived,
            penaltiesTotal,
            arrearsBalance,
            netPosition,
            history
        };
    }
}

module.exports = LedgerService;
