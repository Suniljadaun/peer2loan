const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Payment = require('../backend/models/Payment');

describe('Feature Verification - Payout Execution', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId, cycleId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Payout Admin', email: `payout_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Payout Member', email: `payout_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Payout Group',
                contributionAmount: 1000,
                totalCycles: 2,
                rules: { quorum: 50 }
            });
        groupId = groupRes.body._id;

        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Start Group
        const startRes = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);
        cycleId = startRes.body.cycles[0]._id;

        // Make Cycle Ready for Payout
        const payRes = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/payments/${payRes.body.payment._id}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });
    });

    test('should execute payout successfully', async () => {
        // Check initial status
        let cycle = await Cycle.findById(cycleId);
        expect(cycle.status).toBe('READY_FOR_PAYOUT');

        // Execute Payout
        const res = await request(app)
            .post(`/api/cycles/${cycleId}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                amount: 1000,
                recipientId: adminUser._id, // Admin is the recipient for cycle 1 (default order)
                method: 'BANK_TRANSFER',
                reference: 'PAYOUT123'
            });

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('COMPLETED');

        // Verify Cycle Completed
        cycle = await Cycle.findById(cycleId);
        expect(cycle.status).toBe('COMPLETED');

        // Verify Next Cycle Active
        const nextCycle = await Cycle.findOne({ groupId, cycleNumber: 2 });
        expect(nextCycle.status).toBe('ACTIVE');
    });

    test('should fail payout if cycle not ready', async () => {
        // Create a new group that is NOT ready
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'Not Ready Group', contributionAmount: 1000, totalCycles: 1 });
        const gId = groupRes.body._id;

        await request(app)
            .post(`/api/groups/${gId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const cycles = await Cycle.find({ groupId: gId });
        const cId = cycles[0]._id;

        const res = await request(app)
            .post(`/api/cycles/${cId}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 1000, recipientId: adminUser._id });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/not ready/i);
    });
});
