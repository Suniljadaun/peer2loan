const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');

describe('API Tests - Duplicate Payment Detection', () => {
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

        // Create Group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Duplicate Test Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30 // Ensure window is open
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
        if (cycles.length > 0) {
            cycleId = cycles[0]._id;
        } else {
            const upcoming = await Cycle.findOne({ groupId, status: 'UPCOMING' });
            if (upcoming) {
                cycleId = upcoming._id;
                await request(app)
                    .put(`/api/cycles/${cycleId}/open`)
                    .set('x-user-id', adminUser._id);
            }
        }
    });

    describe('❌ Duplicate Detection', () => {
        test('should return 409 Conflict for same member paying twice for same cycle', async () => {
            // First payment
            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_UNIQUE_1',
                    proofUrl: 'url1'
                });

            // Second payment attempt
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_UNIQUE_2', // Different reference
                    proofUrl: 'url2'
                });

            expect(response.status).toBe(409);
            expect(response.body.error).toMatch(/already paid/i);
        });

        test('should return 409 Conflict for duplicate transaction reference (different members)', async () => {
            // Create another member
            const m2Response = await request(app)
                .post('/api/register')
                .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
            const member2 = m2Response.body.user || m2Response.body;

            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: member2.email });

            // Member 1 pays with Ref A
            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_SHARED_REF',
                    proofUrl: 'url1'
                });

            // Member 2 tries to pay with Ref A
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member2._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_SHARED_REF', // Same reference
                    proofUrl: 'url2'
                });

            expect(response.status).toBe(409);
            expect(response.body.error).toMatch(/reference already exists/i);
        });

        test('should return 409 Conflict for duplicate transaction reference (same member, different cycle)', async () => {
            // Note: This scenario assumes global uniqueness of transactionReference.
            // If we only enforce uniqueness per cycle, this test would fail (or need adjustment).
            // Based on implementation "Payment.findOne({ transactionReference })", it is global.

            // Member 1 pays for Cycle 1
            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_GLOBAL_REF',
                    proofUrl: 'url1'
                });

            // Fetch the second cycle (already created by group start)
            const cycle2 = await Cycle.findOne({ groupId, cycleNumber: 2 });

            // Ensure cycle 2 is open/active for payment
            cycle2.status = 'ACTIVE';
            cycle2.startDate = new Date();
            cycle2.endDate = new Date();
            cycle2.endDate.setDate(cycle2.endDate.getDate() + 30);
            await cycle2.save();

            // Member 1 tries to pay for Cycle 2 with SAME reference
            const response = await request(app)
                .post(`/api/cycles/${cycle2._id}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_GLOBAL_REF',
                    proofUrl: 'url2'
                });

            expect(response.status).toBe(409);
            expect(response.body.error).toMatch(/reference already exists/i);
        });
    });
});
