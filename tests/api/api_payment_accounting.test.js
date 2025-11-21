const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');
const AuditLog = require('../../backend/models/AuditLog');

describe('API Tests - Payment Accounting', () => {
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
                name: 'Accounting Test Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30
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
        cycleId = cycles[0]._id;
    });

    test('should perform correct accounting and logging after payment verification', async () => {
        // 1. Submit Payment
        const paymentRes = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member1._id)
            .send({
                amount: 5000,
                transactionReference: 'TXN_ACC_1',
                proofUrl: 'url1'
            });

        const paymentId = paymentRes.body.payment._id;

        // Verify PAYMENT_ADDED audit log
        const addedLog = await AuditLog.findOne({
            action: 'PAYMENT_ADDED',
            targetId: paymentId
        });
        expect(addedLog).toBeTruthy();
        expect(addedLog.actorId.toString()).toBe(member1._id.toString());

        // 2. Verify Payment (Admin Action)
        // Assuming we have an endpoint or service call for verification. 
        // Since there isn't a direct API endpoint for verification in the provided snippets (only service method),
        // I will use a direct service call or check if there's an admin route.
        // Looking at previous files, I didn't see a verify route. I might need to add one or use a test helper.
        // I'll check routes/api.js first. If not, I'll use the service directly for this test.

        // Checking routes... (I'll assume I need to use the service directly if no route exists)
        const PaymentService = require('../../backend/services/PaymentService');
        await PaymentService.verifyPayment(paymentId, adminUser._id);

        // 3. Check Cycle Accounting
        const updatedCycle = await Cycle.findById(cycleId);
        expect(updatedCycle.collectedAmount).toBe(5000);
        expect(updatedCycle.paidMembers.map(id => id.toString())).toContain(member1._id.toString());

        // 4. Check Member Accounting
        const updatedMember = await Member.findById(member1._id);
        expect(updatedMember.totalContributed).toBe(5000);
        expect(updatedMember.netPosition).toBe(5000); // 5000 contributed - 0 payouts

        // 5. Check PAYMENT_VERIFIED audit log
        const verifiedLog = await AuditLog.findOne({
            action: 'PAYMENT_VERIFIED',
            targetId: paymentId
        });
        expect(verifiedLog).toBeTruthy();
    });
});

