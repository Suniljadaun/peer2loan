const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');
const Penalty = require('../../backend/models/Penalty');
const Notification = require('../../backend/models/Notification');

describe('API Tests - Payment Handling', () => {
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
                name: 'Payment Test Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 5,
                    gracePeriodDays: 2,
                    penaltyRate: 100,
                    penaltyType: 'FIXED'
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
        if (cycles.length > 0) {
            cycleId = cycles[0]._id;
        } else {
            // If no active cycle (e.g. start date future), manually open one
            const upcoming = await Cycle.findOne({ groupId, status: 'UPCOMING' });
            if (upcoming) {
                cycleId = upcoming._id;
                await request(app)
                    .put(`/api/cycles/${cycleId}/open`)
                    .set('x-user-id', adminUser._id);
            }
        }
    });

    describe('✅ Payment Submission', () => {
        test('should submit payment successfully with valid data', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN123456',
                    proofUrl: 'http://example.com/proof.jpg'
                });

            expect(response.status).toBe(201);
            expect(response.body.payment).toBeDefined();
            expect(response.body.payment.status).toBe('PENDING');
            expect(response.body.payment.amount).toBe(5000);
            expect(response.body.payment.memberId.toString()).toBe(member1._id.toString());
        });

        test('should create payment record in database', async () => {
            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_DB_CHECK',
                    proofUrl: 'http://example.com/proof.jpg'
                });

            const payment = await Payment.findOne({
                cycleId,
                memberId: member1._id,
                transactionReference: 'TXN_DB_CHECK'
            });

            expect(payment).toBeTruthy();
            expect(payment.status).toBe('PENDING');
            expect(payment.groupId.toString()).toBe(groupId);
        });

        test('should send payment confirmation notification', async () => {
            await Notification.deleteMany({});

            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_NOTIF',
                    proofUrl: 'http://example.com/proof.jpg'
                });

            const notification = await Notification.findOne({
                recipientId: member1._id,
                type: 'PAYMENT_CONFIRMATION'
            });

            expect(notification).toBeTruthy();
            expect(notification.title).toContain('Payment Received');
        });
    });

    describe('❌ Duplicate & Validation', () => {
        test('should prevent duplicate payment for same cycle', async () => {
            // First payment
            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_1',
                    proofUrl: 'url1'
                });

            // Second payment attempt
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_2',
                    proofUrl: 'url2'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/already paid/i);
        });

        test('should return 404 for non-existent cycle', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const response = await request(app)
                .post(`/api/cycles/${fakeId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_FAIL',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(404); // Controller returns 404 for not found
            expect(response.body.error).toMatch(/not found/i);
        });
    });

    describe('⚠️ Late Payment & Penalties', () => {
        test('should apply penalty for late payment (after grace period)', async () => {
            // Manually update cycle endDate to be in the past (beyond grace period)
            const cycle = await Cycle.findById(cycleId);
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 10); // 10 days ago
            cycle.endDate = pastDate;
            await cycle.save();

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_LATE',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(201);

            // Check for penalty
            const penalty = await Penalty.findOne({
                cycleId,
                memberId: member1._id,
                reason: 'LATE_PAYMENT'
            });

            expect(penalty).toBeTruthy();
            expect(penalty.amount).toBe(100); // Fixed penalty from setup
            expect(penalty.status).toBe('PENDING');
        });

        test('should NOT apply penalty if within grace period', async () => {
            // Update cycle endDate to be yesterday (late but within 2 days grace)
            const cycle = await Cycle.findById(cycleId);
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            cycle.endDate = yesterday;
            await cycle.save();

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member2._id) // Use member2
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_GRACE',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(201);

            const penalty = await Penalty.findOne({
                cycleId,
                memberId: member2._id
            });

            expect(penalty).toBeNull();
        });

        test('should send late fee notification', async () => {
            // Set late date
            const cycle = await Cycle.findById(cycleId);
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 10);
            cycle.endDate = pastDate;
            await cycle.save();

            // Clear notifications
            await Notification.deleteMany({});

            await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_LATE_NOTIF',
                    proofUrl: 'url'
                });

            const notification = await Notification.findOne({
                recipientId: member1._id,
                type: 'LATE_FEE'
            });

            expect(notification).toBeTruthy();
            expect(notification.title).toContain('Late Fee');
        });
    });

    describe('🔒 Payment Window Validation', () => {
        test('should reject payment for COMPLETED cycle', async () => {
            const cycle = await Cycle.findById(cycleId);
            cycle.status = 'COMPLETED';
            await cycle.save();

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_CLOSED',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/completed cycle/i);
        });

        test('should reject early payment (before window opens)', async () => {
            // Create a future cycle
            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 20); // 20 days in future

            const cycle = await Cycle.findById(cycleId);
            cycle.endDate = futureDate;
            cycle.status = 'ACTIVE'; // Ensure it's active so status check passes
            await cycle.save();

            // Group has 5 days payment window. 
            // Window opens at T-5. Current is T-20 relative to end.
            // So now < windowStart (T-5)

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_EARLY',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/window not open/i);
        });

        test('should reject late payment if NO grace period (Strict Deadline)', async () => {
            // Update group rules to 0 grace days
            const group = await Group.findById(groupId);
            group.rules.gracePeriodDays = 0;
            await group.save();

            // Update cycle to be yesterday (late)
            const cycle = await Cycle.findById(cycleId);
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            cycle.endDate = yesterday;
            cycle.status = 'ACTIVE';
            await cycle.save();

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .send({
                    amount: 5000,
                    transactionReference: 'TXN_STRICT',
                    proofUrl: 'url'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/deadline passed/i);
        });
    });
});
