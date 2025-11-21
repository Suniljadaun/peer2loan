const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payout = require('../../backend/models/Payout');
const PaymentService = require('../../backend/services/PaymentService');

describe('API Tests - Pot Readiness Logic', () => {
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

        // Create Group with 2 members + admin = 3 total? No, admin + 2 members.
        // Let's assume admin doesn't pay for simplicity, or we add admin as member.
        // Group config: contribution 5000.
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Pot Readiness Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30,
                    quorum: 100 // Require 100% collection
                }
            });
        groupId = groupResponse.body._id;

        // Add members
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member1.email });

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member2.email });

        // Start Group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        // Get Active Cycle
        const cycles = await Cycle.find({ groupId, status: 'ACTIVE' });
        cycleId = cycles[0]._id;

        // Update cycle expected pot amount to 10000 (2 members * 5000)
        // The start logic might calculate based on members. 
        // Let's verify expectedPotAmount.
        // If admin is also a member (adminId is usually added as member), then 3 members -> 15000.
        // GroupController.createGroup adds admin as member.
        // So expectedPotAmount should be 15000.
    });

    test('should update status to READY_FOR_PAYOUT and create scheduled payout when quorum reached', async () => {
        // 1. Member 1 Pays
        const p1 = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'TXN_1', proofUrl: 'url1' });
        await PaymentService.verifyPayment(p1.body.payment._id, adminUser._id);

        // Check status - should still be ACTIVE (5000 < 15000)
        let cycle = await Cycle.findById(cycleId);
        expect(cycle.status).toBe('ACTIVE');
        expect(cycle.readyTimestamp).toBeFalsy();

        // 2. Member 2 Pays
        const p2 = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member2._id)
            .send({ amount: 5000, transactionReference: 'TXN_2', proofUrl: 'url2' });
        await PaymentService.verifyPayment(p2.body.payment._id, adminUser._id);

        // Check status - still ACTIVE (10000 < 15000)
        cycle = await Cycle.findById(cycleId);
        expect(cycle.status).toBe('ACTIVE');

        // 3. Admin Pays (3rd member)
        const p3 = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', adminUser._id)
            .send({ amount: 5000, transactionReference: 'TXN_3', proofUrl: 'url3' });
        await PaymentService.verifyPayment(p3.body.payment._id, adminUser._id);

        // Check status - Should be READY_FOR_PAYOUT (15000 == 15000)
        cycle = await Cycle.findById(cycleId);
        expect(cycle.status).toBe('READY_FOR_PAYOUT');
        expect(cycle.readyTimestamp).toBeTruthy();

        // Check Payout Record
        const payout = await Payout.findOne({ cycleId });
        expect(payout).toBeTruthy();
        expect(payout.status).toBe('SCHEDULED');
        expect(payout.amount).toBe(15000);
        expect(payout.recipientId.toString()).toBe(cycle.payoutRecipient.toString());
    });

    test('should reject payout execution if pot is incomplete (400)', async () => {
        // 1. Member 1 Pays (Partial pot)
        const p1 = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'TXN_PARTIAL', proofUrl: 'url1' });
        await PaymentService.verifyPayment(p1.body.payment._id, adminUser._id);

        // 2. Try to Execute Payout
        const response = await request(app)
            .post(`/api/cycles/${cycleId}/payout`) // Assuming this is the route mapped to executePayout
            .set('x-user-id', adminUser._id)
            .send({
                transactionReference: 'PAYOUT_TXN',
                proofUrl: 'payout_proof',
                recipientId: member1._id, // Override recipient
                amount: 5000
            });

        expect(response.status).toBe(400);
        expect(response.body.error).toMatch(/pot incomplete/i);
    });
});
