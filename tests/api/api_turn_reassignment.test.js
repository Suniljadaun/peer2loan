const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payout = require('../../backend/models/Payout');

describe('API Tests - Turn Reassignment', () => {
    let adminUser, member1, member2;
    let groupId, cycleId;

    beforeEach(async () => {
        // Create admin
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });
        adminUser = adminResponse.body.user || adminResponse.body;

        // Create members
        const m1Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member One', email: 'member1@test.com', password: 'pass123' });
        member1 = m1Response.body.user || m1Response.body;

        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
        member2 = m2Response.body.user || m2Response.body;

        // Create Group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Reassign Group',
                contributionAmount: 5000,
                totalCycles: 2,
                cycleDurationDays: 30
            });
        groupId = groupResponse.body._id;

        // Add members
        await request(app).post(`/api/groups/${groupId}/members`).set('x-user-id', adminUser._id).send({ email: member1.email });
        await request(app).post(`/api/groups/${groupId}/members`).set('x-user-id', adminUser._id).send({ email: member2.email });

        // Start Group
        await request(app).post(`/api/groups/${groupId}/start`).set('x-user-id', adminUser._id);

        // Get Cycle 1
        const cycles = await Cycle.find({ groupId, cycleNumber: 1 });
        cycleId = cycles[0]._id;
    });

    test('should reassign turn and update cycle and scheduled payout', async () => {
        // Initially Member 1 is recipient (usually, or random, but let's check)
        let cycle = await Cycle.findById(cycleId);
        const originalRecipient = cycle.payoutRecipient;

        // Determine new recipient (the one who isn't original)
        const newRecipientId = originalRecipient.toString() === member1._id.toString() ? member2._id : member1._id;

        // Create a Scheduled Payout (simulate pot ready)
        await Payout.create({
            groupId,
            cycleId,
            recipientId: originalRecipient,
            amount: 10000,
            status: 'SCHEDULED'
        });

        // Reassign Turn
        const res = await request(app)
            .put(`/api/cycles/${cycleId}/reassign`)
            .set('x-user-id', adminUser._id)
            .send({ newRecipientId });

        expect(res.status).toBe(200);
        expect(res.body.payoutRecipient).toBe(newRecipientId.toString());

        // Verify Cycle Update
        cycle = await Cycle.findById(cycleId);
        expect(cycle.payoutRecipient.toString()).toBe(newRecipientId.toString());

        // Verify Payout Update
        const payout = await Payout.findOne({ cycleId, status: 'SCHEDULED' });
        expect(payout.recipientId.toString()).toBe(newRecipientId.toString());
    });
});
