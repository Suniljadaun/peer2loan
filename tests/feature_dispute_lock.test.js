const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Dispute = require('../backend/models/Dispute');
const Payment = require('../backend/models/Payment');

describe('Feature Verification - Lock Logic During Dispute', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId, cycleId, paymentId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Lock Admin', email: `lock_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Lock Member', email: `lock_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Lock Test Group',
                contributionAmount: 1000,
                totalCycles: 2
            });
        groupId = groupRes.body._id;

        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Start Group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        // Get cycle
        const Cycle = require('../backend/models/Cycle');
        const cycle = await Cycle.findOne({ groupId, status: 'ACTIVE' });
        cycleId = cycle._id;

        // Member makes payment
        const paymentRes = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });

        // Get payment ID
        const payment = await Payment.findOne({ cycleId, memberId: memberUser._id });
        paymentId = payment._id;
    });

    test('should block payment verification when open dispute exists', async () => {
        // Raise dispute on the payment
        const disputeRes = await request(app)
            .post('/api/disputes')
            .set('Authorization', `Bearer ${memberToken}`)
            .send({
                groupId: groupId.toString(),
                targetModel: 'Payment',
                targetId: paymentId.toString(),
                reason: 'Amount is incorrect'
            });

        expect(disputeRes.status).toBe(201);
        expect(disputeRes.body._id).toBeTruthy();

        // Verify dispute exists in DB
        const dispute = await Dispute.findById(disputeRes.body._id);
        expect(dispute).toBeTruthy();
        expect(dispute.status).toBe('OPEN');
        expect(dispute.targetId.toString()).toBe(paymentId.toString());

        // Try to verify payment (should be blocked)
        const res = await request(app)
            .post(`/api/payments/${paymentId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        expect(res.status).toBe(423); // 423 Locked
        expect(res.body.error).toMatch(/dispute/i);
        expect(res.body.disputeId).toBeTruthy();
    });

    test('should allow payment verification after dispute is resolved', async () => {
        // Raise dispute
        const disputeRes = await request(app)
            .post('/api/disputes')
            .set('Authorization', `Bearer ${memberToken}`)
            .send({
                groupId: groupId.toString(),
                targetModel: 'Payment',
                targetId: paymentId.toString(),
                reason: 'Amount is incorrect'
            });

        const disputeId = disputeRes.body._id;

        // Resolve dispute
        await request(app)
            .post(`/api/disputes/${disputeId}/resolve`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                resolution: 'Verified amount is correct',
                outcome: 'REJECTED'
            });

        // Now verification should work
        const res = await request(app)
            .post(`/api/payments/${paymentId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        expect(res.status).toBe(200);
        // Check payment in DB directly since response structure varies
        const updatedPayment = await Payment.findById(paymentId);
        expect(updatedPayment.status).toBe('VERIFIED');
    });

    test('should allow payment verification when no dispute exists', async () => {
        // Verify without any dispute (should work)
        const res = await request(app)
            .post(`/api/payments/${paymentId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        expect(res.status).toBe(200);
        // Check payment in DB directly
        const updatedPayment = await Payment.findById(paymentId);
        expect(updatedPayment.status).toBe('VERIFIED');
    });
});
