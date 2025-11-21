const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');
const Payout = require('../../backend/models/Payout');
const Penalty = require('../../backend/models/Penalty');

describe('API Tests - Ledger', () => {
    let adminUser, member1;
    let groupId, cycleId;

    beforeEach(async () => {
        // Create admin
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin Ledger', email: 'admin.ledger@test.com', password: 'pass123' });
        adminUser = adminResponse.body.user || adminResponse.body;

        // Create member
        const m1Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Ledger', email: 'member.ledger@test.com', password: 'pass123' });
        member1 = m1Response.body.user || m1Response.body;

        // Create Group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Ledger Group',
                contributionAmount: 5000,
                totalCycles: 2,
                cycleDurationDays: 30
            });
        groupId = groupResponse.body._id;

        // Add member
        await request(app).post(`/api/groups/${groupId}/members`).set('x-user-id', adminUser._id).send({ email: member1.email });

        // Start Group
        await request(app).post(`/api/groups/${groupId}/start`).set('x-user-id', adminUser._id);

        // Get Cycle 1
        const cycles = await Cycle.find({ groupId, cycleNumber: 1 });
        cycleId = cycles[0]._id;
    });

    test('should return correct Group Ledger with balance and cycle details', async () => {
        // 1. Make a Payment
        await Payment.create({
            groupId,
            cycleId,
            memberId: member1._id,
            amount: 5000,
            status: 'VERIFIED',
            paidAt: new Date()
        });

        // 2. Create a Penalty (to test balance calc)
        await Penalty.create({
            groupId,
            memberId: member1._id,
            amount: 100,
            reason: 'Late',
            status: 'PAID' // Assuming paid penalties count towards balance
        });

        // 3. Create a Payout
        await Payout.create({
            groupId,
            cycleId,
            recipientId: adminUser._id,
            amount: 5000,
            status: 'COMPLETED',
            processedAt: new Date()
        });

        const res = await request(app)
            .get(`/api/groups/${groupId}/ledger`)
            .set('x-user-id', adminUser._id);

        expect(res.status).toBe(200);
        expect(res.body.groupName).toBe('Ledger Group');

        // Balance = 5000 (Collected) + 100 (Penalty) - 5000 (Payout) = 100
        expect(res.body.groupBalance).toBe(100);

        expect(res.body.ledger).toHaveLength(2); // 2 cycles
        expect(res.body.ledger[0].collectedAmount).toBe(5000);
        expect(res.body.ledger[0].payoutAmount).toBe(5000);

        // Variance = Collected (5000) - Expected (10000 - 2 members * 5000) = -5000
        // (Admin didn't pay in this test setup)
        expect(res.body.ledger[0].variance).toBe(-5000);
    });

    test('should return correct Member Ledger', async () => {
        // 1. Make a Payment
        await Payment.create({
            groupId,
            cycleId,
            memberId: member1._id,
            amount: 5000,
            status: 'VERIFIED',
            paidAt: new Date()
        });

        // 2. Create a Penalty
        await Penalty.create({
            groupId,
            memberId: member1._id,
            amount: 100,
            reason: 'Late',
            status: 'PAID'
        });

        // 3. Receive a Payout (simulate)
        await Payout.create({
            groupId,
            cycleId,
            recipientId: member1._id,
            amount: 10000,
            status: 'COMPLETED',
            processedAt: new Date()
        });

        const res = await request(app)
            .get(`/api/members/${member1._id}/ledger`)
            .set('x-user-id', member1._id);

        expect(res.status).toBe(200);
        expect(res.body.totalContributed).toBe(5000);
        expect(res.body.totalPayoutsReceived).toBe(10000);
        expect(res.body.penaltiesTotal).toBe(100);

        // Net Position = 5000 - 10000 - 100 = -5100
        expect(res.body.netPosition).toBe(-5100);

        expect(res.body.history).toHaveLength(3); // Payment, Penalty, Payout
    });
});
