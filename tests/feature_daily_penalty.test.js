const mongoose = require('mongoose');
const PenaltyCheckerService = require('../backend/services/PenaltyCheckerService');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Member = require('../backend/models/Member');
const Penalty = require('../backend/models/Penalty');
const Payment = require('../backend/models/Payment');

describe('Feature: Daily Penalty Logic', () => {
    let group, cycle, member;

    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/peer2loan_test');
        }
    });

    afterAll(async () => {
        await mongoose.connection.close();
    });

    beforeEach(async () => {
        await Penalty.deleteMany({});
        await Group.deleteMany({});
        await Cycle.deleteMany({});
        await Member.deleteMany({});
        await Payment.deleteMany({});

        member = await Member.create({ name: 'Test Member', email: 'test@example.com', password: 'password' });

        group = await Group.create({
            name: 'Test Group',
            contributionAmount: 10000, // 10k
            totalCycles: 10,
            members: [member._id],
            adminId: member._id,
            rules: { gracePeriodDays: 0 } // Immediate penalty for testing
        });

        // Create a cycle that ended yesterday (so grace period is over)
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        cycle = await Cycle.create({
            groupId: group._id,
            cycleNumber: 1,
            startDate: new Date(yesterday.getTime() - 86400000 * 30),
            endDate: yesterday, // Ended yesterday
            status: 'ACTIVE',
            expectedPotAmount: 10000
        });
    });

    test('should apply 0.5% penalty daily', async () => {
        // Run penalty checker
        await PenaltyCheckerService.checkCyclePenalties(cycle);

        // Check penalty
        const penalties = await Penalty.find({ memberId: member._id });
        expect(penalties.length).toBe(1);

        // 0.5% of 10000 is 50
        expect(penalties[0].amount).toBe(50);
        expect(penalties[0].reason).toContain('Daily Late Penalty');
    });

    test('should be idempotent for the same day', async () => {
        // Run twice
        await PenaltyCheckerService.checkCyclePenalties(cycle);
        await PenaltyCheckerService.checkCyclePenalties(cycle);

        const penalties = await Penalty.find({ memberId: member._id });
        expect(penalties.length).toBe(1); // Should still be 1
    });
});
