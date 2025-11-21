const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Cycle = require('../backend/models/Cycle');
const Payout = require('../backend/models/Payout');

describe('Feature Verification - Payout Override', () => {
    let adminUser, adminToken;
    let member1User, member1Token;
    let member2User, member2Token;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Override Admin', email: `override_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member 1
        const member1Res = await request(app)
            .post('/api/register')
            .send({ name: 'Override Member 1', email: `override_m1_${Date.now()}@test.com`, password: 'password123' });
        member1User = member1Res.body.user;
        member1Token = member1Res.body.token;

        // Register Member 2
        const member2Res = await request(app)
            .post('/api/register')
            .send({ name: 'Override Member 2', email: `override_m2_${Date.now()}@test.com`, password: 'password123' });
        member2User = member2Res.body.user;
        member2Token = member2Res.body.token;

        // Create Group (admin is member)
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Override Group',
                contributionAmount: 1000,
                totalCycles: 2
            });
        groupId = groupRes.body._id;

        // Add Members
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: member1User.email });

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: member2User.email });

        // Start Group (generates cycles with turn order)
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);
    });

    test('should use scheduled recipient when no override provided', async () => {
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        const cycle1 = cycles[0];

        // Make all payments to make pot ready
        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${member1Token}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${member2Token}`)
            .send({ amount: 1000, method: 'CASH' });

        // Verify all payments
        const cycleAfterPayments = await Cycle.findById(cycle1._id);
        const Payment = require('../backend/models/Payment');
        const payments = await Payment.find({ cycleId: cycle1._id });

        for (const payment of payments) {
            await request(app)
                .post(`/api/payments/${payment._id}/verify`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ status: 'VERIFIED' });
        }

        // Execute payout without specifying recipient (should use scheduled)
        const payoutRes = await request(app)
            .post(`/api/cycles/${cycle1._id}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 3000 }); // No recipientId specified

        expect(payoutRes.status).toBe(200);

        // Verify payout went to scheduled recipient
        const payout = await Payout.findOne({ cycleId: cycle1._id });
        expect(payout.recipientId.toString()).toBe(cycle1.payoutRecipient.toString());
    });

    test('should allow admin to override payout recipient', async () => {
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        const cycle1 = cycles[0];
        const scheduledRecipient = cycle1.payoutRecipient;

        // Determine an override recipient (different from scheduled)
        const members = [adminUser._id, member1User._id, member2User._id];
        const overrideRecipient = members.find(m => m.toString() !== scheduledRecipient.toString());

        // Make all payments
        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${member1Token}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/cycles/${cycle1._id}/pay`)
            .set('Authorization', `Bearer ${member2Token}`)
            .send({ amount: 1000, method: 'CASH' });

        // Verify all payments
        const Payment = require('../backend/models/Payment');
        const payments = await Payment.find({ cycleId: cycle1._id });

        for (const payment of payments) {
            await request(app)
                .post(`/api/payments/${payment._id}/verify`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ status: 'VERIFIED' });
        }

        // Execute payout with override recipient
        const payoutRes = await request(app)
            .post(`/api/cycles/${cycle1._id}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                amount: 3000,
                recipientId: overrideRecipient.toString()
            });

        expect(payoutRes.status).toBe(200);

        // Verify payout went to override recipient, not scheduled
        const payout = await Payout.findOne({ cycleId: cycle1._id });
        expect(payout.recipientId.toString()).toBe(overrideRecipient.toString());
        expect(payout.recipientId.toString()).not.toBe(scheduledRecipient.toString());
    });
});
