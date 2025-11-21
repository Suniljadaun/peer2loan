const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');

describe('API Tests - Payment Flow', () => {
    let adminUser, member2, member3;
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

        // Create users
        const admin = await request(app)
            .post('/api/register')
            .send({ name: 'Admin', email: 'admin@test.com', password: 'pass123' });
        adminUser = admin.body;

        const m2 = await request(app)
            .post('/api/register')
            .send({ name: 'Member2', email: 'member2@test.com', password: 'pass123' });
        member2 = m2.body;

        const m3 = await request(app)
            .post('/api/register')
            .send({ name: 'Member3', email: 'member3@test.com', password: 'pass123' });
        member3 = m3.body;

        // Create and start group
        const group = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({ name: 'Test Group', contributionAmount: 1000, totalCycles: 3 });
        groupId = group.body._id;

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: 'member2@test.com' });

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: 'member3@test.com' });

        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        const cycles = await Cycle.findOne({ groupId, status: 'ACTIVE' });
        cycleId = cycles._id;
    });

    describe('POST /api/payments - Record Payment', () => {
        test('should record on-time payment', async () => {
            const response = await request(app)
                .post('/api/payments')
                .set('x-user-id', adminUser._id)
                .send({
                    groupId,
                    cycleId,
                    amount: 1000,
                    transactionReference: 'UPI-TEST-001'
                });

            expect(response.status).toBe(201);
            expect(response.body).toHaveProperty('_id');
            expect(response.body.amount).toBe(1000);
            expect(response.body.status).toBe('PENDING');

            // Verify cycle pot updated
            const cycle = await Cycle.findById(cycleId);
            expect(cycle.collectedAmount).toBe(1000);
        });

        test('should prevent duplicate payment with same reference', async () => {
            // First payment
            await request(app)
                .post('/api/payments')
                .set('x-user-id', adminUser._id)
                .send({
                    groupId,
                    cycleId,
                    amount: 1000,
                    transactionReference: 'UPI-DUPLICATE'
                });

            // Second payment with same reference
            const response = await request(app)
                .post('/api/payments')
                .set('x-user-id', adminUser._id)
                .send({
                    groupId,
                    cycleId,
                    amount: 1000,
                    transactionReference: 'UPI-DUPLICATE'
                });

            expect(response.status).toBe(409);
        });

        test('should reject payment with invalid amount', async () => {
            const response = await request(app)
                .post('/api/payments')
                .set('x-user-id', adminUser._id)
                .send({
                    groupId,
                    cycleId,
                    amount: -100,
                    transactionReference: 'UPI-INVALID'
                });

            expect(response.status).toBe(400);
        });

        test('should reject payment without authentication', async () => {
            const response = await request(app)
                .post('/api/payments')
                .send({
                    groupId,
                    cycleId,
                    amount: 1000,
                    transactionReference: 'UPI-NO-AUTH'
                });

            expect(response.status).toBe(401);
        });
    });

    describe('POST /api/payments/:id/verify - Verify Payment', () => {
        let paymentId;

        beforeEach(async () => {
            const payment = await request(app)
                .post('/api/payments')
                .set('x-user-id', member2._id)
                .send({
                    groupId,
                    cycleId,
                    amount: 1000,
                    transactionReference: 'UPI-VERIFY-TEST'
                });
            paymentId = payment.body._id;
        });

        test('should verify payment by admin', async () => {
            const response = await request(app)
                .post(`/api/payments/${paymentId}/verify`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);
            expect(response.body.status).toBe('VERIFIED');
        });

        test('should reject verification by non-admin', async () => {
            const response = await request(app)
                .post(`/api/payments/${paymentId}/verify`)
                .set('x-user-id', member3._id);

            expect(response.status).toBe(403);
        });
    });

    describe('Data Integrity - Payment Totals', () => {
        test('should maintain correct pot total after multiple payments', async () => {
            // All members pay
            await request(app)
                .post('/api/payments')
                .set('x-user-id', adminUser._id)
                .send({ groupId, cycleId, amount: 1000, transactionReference: 'UPI-1' });

            await request(app)
                .post('/api/payments')
                .set('x-user-id', member2._id)
                .send({ groupId, cycleId, amount: 1000, transactionReference: 'UPI-2' });

            await request(app)
                .post('/api/payments')
                .set('x-user-id', member3._id)
                .send({ groupId, cycleId, amount: 1000, transactionReference: 'UPI-3' });

            // Verify totals
            const cycle = await Cycle.findById(cycleId);
            const payments = await Payment.find({ cycleId });
            const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

            expect(cycle.collectedAmount).toBe(3000);
            expect(totalPaid).toBe(3000);
            expect(cycle.collectedAmount).toBe(cycle.expectedPotAmount);
        });
    });
});
