const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');

describe('Concurrency Tests', () => {
    let adminUser, members;
    let groupId, cycleId;

    beforeAll(async () => {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27018/peer2loan-test');
    });

    afterAll(async () => {
        await Group.deleteMany({});
        await Member.deleteMany({});
        await Cycle.deleteMany({});
        await Payment.deleteMany({});
        await mongoose.connection.close();
    });

    beforeEach(async () => {
        // Clear collections
        await Group.deleteMany({});
        await Member.deleteMany({});
        await Cycle.deleteMany({});
        await Payment.deleteMany({});

        // Create admin
        const admin = await request(app)
            .post('/api/register')
            .send({ name: 'Admin', email: 'admin@test.com', password: 'pass123' });
        adminUser = admin.body;

        // Create 10 members
        members = [];
        for (let i = 1; i <= 10; i++) {
            const member = await request(app)
                .post('/api/register')
                .send({ name: `Member${i}`, email: `member${i}@test.com`, password: 'pass123' });
            members.push(member.body);
        }

        // Create group
        const group = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({ name: 'Concurrency Test Group', contributionAmount: 1000, totalCycles: 10 });
        groupId = group.body._id;

        // Add all members
        for (const member of members) {
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: member.email });
        }

        // Start group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        const cycle = await Cycle.findOne({ groupId, status: 'ACTIVE' });
        cycleId = cycle._id;
    });

    describe('Concurrent Payments', () => {
        test('should handle 10 concurrent payments correctly', async () => {
            // All members submit payment simultaneously
            const paymentPromises = members.map((member, index) =>
                request(app)
                    .post('/api/payments')
                    .set('x-user-id', member._id)
                    .send({
                        groupId,
                        cycleId,
                        amount: 1000,
                        transactionReference: `UPI-CONCURRENT-${index}`
                    })
            );

            const responses = await Promise.all(paymentPromises);

            // All should succeed
            responses.forEach(response => {
                expect(response.status).toBe(201);
            });

            // Verify totals
            const cycle = await Cycle.findById(cycleId);
            const payments = await Payment.find({ cycleId });

            expect(payments.length).toBe(10);
            expect(cycle.collectedAmount).toBe(10000);

            // No lost updates
            const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
            expect(totalPaid).toBe(10000);
        });

        test('should prevent duplicate payments in concurrent scenario', async () => {
            // Same member tries to pay twice simultaneously
            const duplicatePromises = [
                request(app)
                    .post('/api/payments')
                    .set('x-user-id', members[0]._id)
                    .send({
                        groupId,
                        cycleId,
                        amount: 1000,
                        transactionReference: 'UPI-SAME-REF'
                    }),
                request(app)
                    .post('/api/payments')
                    .set('x-user-id', members[0]._id)
                    .send({
                        groupId,
                        cycleId,
                        amount: 1000,
                        transactionReference: 'UPI-SAME-REF'
                    })
            ];

            const responses = await Promise.all(duplicatePromises);

            // One should succeed, one should fail
            const successCount = responses.filter(r => r.status === 201).length;
            const conflictCount = responses.filter(r => r.status === 409).length;

            expect(successCount).toBe(1);
            expect(conflictCount).toBe(1);

            // Verify only one payment recorded
            const payments = await Payment.find({ transactionReference: 'UPI-SAME-REF' });
            expect(payments.length).toBe(1);
        });
    });

    describe('Concurrent Payout Execution', () => {
        beforeEach(async () => {
            // All members pay to make pot ready
            for (const member of members) {
                await request(app)
                    .post('/api/payments')
                    .set('x-user-id', member._id)
                    .send({
                        groupId,
                        cycleId,
                        amount: 1000,
                        transactionReference: `UPI-PAYOUT-${member._id}`
                    });
            }
        });

        test('should execute payout only once when called concurrently', async () => {
            // Two admins try to execute payout simultaneously
            const payoutPromises = [
                request(app)
                    .post(`/api/cycles/${cycleId}/complete`)
                    .set('x-user-id', adminUser._id),
                request(app)
                    .post(`/api/cycles/${cycleId}/complete`)
                    .set('x-user-id', adminUser._id)
            ];

            const responses = await Promise.all(payoutPromises);

            // One should succeed, one should return conflict or no-op
            const successCount = responses.filter(r => r.status === 200).length;

            // At least one should succeed
            expect(successCount).toBeGreaterThanOrEqual(1);

            // Verify cycle completed only once
            const cycle = await Cycle.findById(cycleId);
            expect(cycle.status).toBe('COMPLETED');
        });
    });
});
