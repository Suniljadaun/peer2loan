const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Penalty = require('../../backend/models/Penalty');
const Arrear = require('../../backend/models/Arrear');
const PaymentService = require('../../backend/services/PaymentService');

describe('API Tests - Penalty & Arrears', () => {
    let adminUser, member1;
    let groupId, cycleId;

    beforeEach(async () => {
        // Create admin
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });
        adminUser = adminResponse.body.user || adminResponse.body;

        // Create member
        const m1Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member One', email: 'member1@test.com', password: 'pass123' });
        member1 = m1Response.body.user || m1Response.body;

        // Create Group with Penalty Rules and Soft Lock
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Penalty Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30,
                    gracePeriodDays: 5,
                    penaltyType: 'FIXED',
                    penaltyRate: 100,
                    softLock: true
                }
            });
        groupId = groupResponse.body._id;

        // Add member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member1.email });

        // Start Group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        // Get Active Cycle
        const cycles = await Cycle.find({ groupId, status: 'ACTIVE' });
        cycleId = cycles[0]._id;
    });

    test('should create penalty and update ledger for late payment', async () => {
        // Fast forward time to be late (after grace period)
        const cycle = await Cycle.findById(cycleId);
        const newEndDate = new Date();
        newEndDate.setDate(newEndDate.getDate() - 10); // Ended 10 days ago
        cycle.endDate = newEndDate;
        await cycle.save();

        // Make Payment
        const res = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'LATE_TXN', proofUrl: 'url' });

        expect(res.status).toBe(201);

        // Verify Penalty Created
        const penalty = await Penalty.findOne({ memberId: member1._id, cycleId });
        expect(penalty).toBeTruthy();
        expect(penalty.amount).toBe(100);
        expect(penalty.reason).toBe('LATE_PAYMENT');

        // Verify Ledger Update
        const updatedMember = await Member.findById(member1._id);
        expect(updatedMember.penaltiesTotal).toBe(100);
        expect(updatedMember.netPosition).toBe(-100); // Starts at 0, penalty subtracts
    });

    test('should generate arrears and enforce soft lock', async () => {
        // 1. Generate Arrears for current cycle (simulating end of cycle)
        // Member1 hasn't paid
        const resGen = await request(app)
            .post(`/api/cycles/${cycleId}/check-arrears`)
            .set('x-user-id', adminUser._id);
        expect(resGen.status).toBe(200);
        expect(resGen.body.message).toContain('Generated 2 arrears'); // Admin + Member1 (both haven't paid)

        // Verify Arrear Record
        const arrear = await Arrear.findOne({ memberId: member1._id, cycleId });
        expect(arrear).toBeTruthy();
        expect(arrear.status).toBe('PENDING');

        // 2. Get Next Cycle (to test soft lock on next cycle payment)
        // Cycle 2 should have been created by startGroup if totalCycles > 1
        let nextCycle = await Cycle.findOne({ groupId, cycleNumber: 2 });
        if (!nextCycle) {
            nextCycle = await Cycle.create({
                groupId,
                cycleNumber: 2,
                startDate: new Date(),
                endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                status: 'ACTIVE',
                payoutRecipient: member1._id,
                expectedPotAmount: 10000
            });
        } else {
            // Ensure it's active for the test
            nextCycle.status = 'ACTIVE';
            nextCycle.startDate = new Date();
            nextCycle.endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            await nextCycle.save();
        }

        // 3. Attempt Payment for Next Cycle -> Should be Blocked
        const resPay = await request(app)
            .post(`/api/cycles/${nextCycle._id}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'NEXT_TXN', proofUrl: 'url' });

        expect(resPay.status).toBe(400); // Or 500 if error thrown directly
        expect(resPay.body.error).toContain('blocked due to pending arrears');

        // 4. Clear Arrears
        const resClear = await request(app)
            .patch(`/api/members/${member1._id}/arrears/clear`)
            .set('x-user-id', adminUser._id);
        expect(resClear.status).toBe(200);

        // 5. Attempt Payment Again -> Should Succeed
        const resPaySuccess = await request(app)
            .post(`/api/cycles/${nextCycle._id}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'NEXT_TXN_RETRY', proofUrl: 'url' });

        expect(resPaySuccess.status).toBe(201);
    });
});
