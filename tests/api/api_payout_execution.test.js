const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payout = require('../../backend/models/Payout');
const PaymentService = require('../../backend/services/PaymentService');
const path = require('path');
const fs = require('fs');

describe('API Tests - Payout Execution', () => {
    let adminUser, member1;
    let groupId, cycleId, payoutId;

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
                name: 'Payout Exec Group',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30,
                    quorum: 100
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

        // Make Payment to reach quorum (Admin + Member1 = 10000 expected, but let's just pay enough)
        // Actually, expectedPotAmount depends on members. 2 members -> 10000.
        await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', member1._id)
            .send({ amount: 5000, transactionReference: 'TXN_1', proofUrl: 'url1' })
            .then(res => PaymentService.verifyPayment(res.body.payment._id, adminUser._id));

        await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('x-user-id', adminUser._id)
            .send({ amount: 5000, transactionReference: 'TXN_2', proofUrl: 'url2' })
            .then(res => PaymentService.verifyPayment(res.body.payment._id, adminUser._id));

        // Cycle should be READY_FOR_PAYOUT and Payout SCHEDULED
        const payout = await Payout.findOne({ cycleId });
        payoutId = payout._id;
    });

    test('should execute payout successfully with file upload and update ledger', async () => {
        // Create a dummy proof file
        const proofPath = path.join(__dirname, 'test_proof.jpg');
        fs.writeFileSync(proofPath, 'dummy image content');

        const response = await request(app)
            .post(`/api/payouts/${payoutId}/execute`)
            .set('x-user-id', adminUser._id)
            .field('transactionReference', 'PAYOUT_REF_123')
            .attach('proofFile', proofPath);

        // Clean up file
        fs.unlinkSync(proofPath);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('COMPLETED');
        expect(response.body.proofHash).toBeTruthy();

        // Verify DB Updates
        const updatedPayout = await Payout.findById(payoutId);
        expect(updatedPayout.status).toBe('COMPLETED');
        expect(updatedPayout.proofHash).toBeTruthy();

        const updatedCycle = await Cycle.findById(cycleId);
        expect(updatedCycle.status).toBe('COMPLETED'); // CycleService.completeCycle sets it to COMPLETED

        const updatedMember = await Member.findById(updatedPayout.recipientId);
        expect(updatedMember.payoutsReceived.map(id => id.toString())).toContain(payoutId.toString());
        // Net position: Contributed 5000 - Payout 10000 = -5000 (if recipient received full pot)
        // Or if admin received it? Cycle recipient is usually determined by order.
        // Let's check who received it.
        expect(updatedMember.netPosition).toBeLessThan(0);
    });

    test('should handle idempotency (same ref returns 200, diff ref returns 409)', async () => {
        // 1. Execute First Time
        await request(app)
            .post(`/api/payouts/${payoutId}/execute`)
            .set('x-user-id', adminUser._id)
            .send({ transactionReference: 'REF_IDEM', proofUrl: 'url' });

        // 2. Execute Second Time (Same Ref) -> Should be 200 OK (Idempotent)
        const resSame = await request(app)
            .post(`/api/payouts/${payoutId}/execute`)
            .set('x-user-id', adminUser._id)
            .send({ transactionReference: 'REF_IDEM', proofUrl: 'url' });
        expect(resSame.status).toBe(200);

        // 3. Execute Third Time (Diff Ref) -> Should be 409 Conflict
        const resDiff = await request(app)
            .post(`/api/payouts/${payoutId}/execute`)
            .set('x-user-id', adminUser._id)
            .send({ transactionReference: 'REF_NEW', proofUrl: 'url' });
        expect(resDiff.status).toBe(409);
    });
});
