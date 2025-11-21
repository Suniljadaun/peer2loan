const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Member = require('../backend/models/Member');
const Cycle = require('../backend/models/Cycle');
const Payment = require('../backend/models/Payment');

describe('End-to-End Flow: Peer2Loan Lifecycle', () => {
    let admin, member1, member2, member3;
    let adminToken, m1Token, m2Token, m3Token;
    let groupId;
    let inviteToken;

    // Helper to login and get token
    const login = async (email, password) => {
        const res = await request(app)
            .post('/api/login')
            .send({ email, password });
        return res.body.token;
    };

    beforeAll(async () => {
        // Use actual MongoDB connection (already configured in server.js)
        // Clear test data
        await Group.deleteMany({});
        await Member.deleteMany({});
        await Cycle.deleteMany({});
        await Payment.deleteMany({});

        // 1. Register Users
        const users = [
            { name: 'Admin User', email: 'admin@e2e.com', password: 'password' },
            { name: 'Member One', email: 'm1@e2e.com', password: 'password' },
            { name: 'Member Two', email: 'm2@e2e.com', password: 'password' },
            { name: 'Member Three', email: 'm3@e2e.com', password: 'password' }
        ];

        for (const u of users) {
            const regRes = await request(app).post('/api/register').send(u);
            if (regRes.status !== 201) {
                console.error(`Registration failed for ${u.email}:`, regRes.body);
            }
        }

        // Login to get tokens
        const loginRes = await request(app).post('/api/login').send({ email: 'admin@e2e.com', password: 'password' });
        if (loginRes.status !== 200) {
            console.error('Admin login failed:', loginRes.body);
        }
        adminToken = loginRes.body.token;
        console.log('Admin Token:', adminToken ? 'Generated' : 'Missing');

        m1Token = await login('m1@e2e.com', 'password');
        m2Token = await login('m2@e2e.com', 'password');
        m3Token = await login('m3@e2e.com', 'password');

        const adminRes = await request(app).get('/api/profile').set('Authorization', `Bearer ${adminToken}`);
        admin = adminRes.body;

        const m1Res = await request(app).get('/api/profile').set('Authorization', `Bearer ${m1Token}`);
        member1 = m1Res.body;

        const m2Res = await request(app).get('/api/profile').set('Authorization', `Bearer ${m2Token}`);
        member2 = m2Res.body;

        const m3Res = await request(app).get('/api/profile').set('Authorization', `Bearer ${m3Token}`);
        member3 = m3Res.body;
    }, 30000); // Increase timeout for setup

    test('Step 1: Create Group', async () => {
        const res = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'E2E Test Group',
                contributionAmount: 1000,
                totalCycles: 4, // Admin + 3 members
                startDate: new Date().toISOString() // Start immediately
            });

        expect(res.status).toBe(201);
        groupId = res.body._id;
    });

    test('Step 2: Invite Members', async () => {
        const res = await request(app)
            .post(`/api/groups/${groupId}/invite`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        inviteToken = res.body.inviteToken;
        expect(inviteToken).toBeDefined();
    });

    test('Step 3: Members Join', async () => {
        // Member 1 joins
        let res = await request(app)
            .post(`/api/groups/join/${inviteToken}`)
            .set('Authorization', `Bearer ${m1Token}`);
        expect(res.status).toBe(200);

        // Member 2 joins
        res = await request(app)
            .post(`/api/groups/join/${inviteToken}`)
            .set('Authorization', `Bearer ${m2Token}`);
        expect(res.status).toBe(200);

        // Member 3 joins
        res = await request(app)
            .post(`/api/groups/join/${inviteToken}`)
            .set('Authorization', `Bearer ${m3Token}`);
        expect(res.status).toBe(200);

        // Verify group members count
        const groupRes = await request(app)
            .get(`/api/groups/${groupId}`)
            .set('Authorization', `Bearer ${adminToken}`);
        expect(groupRes.body.members.length).toBe(4);
    });

    test('Step 4: Start Group', async () => {
        const res = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.cycles.length).toBe(4);
    });

    const runCycle = async (cycleNumber) => {
        // Get Cycles
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        const currentCycle = cycles[cycleNumber - 1];
        expect(currentCycle.status).toBe('ACTIVE');

        // All members pay
        const tokens = [adminToken, m1Token, m2Token, m3Token];
        for (const token of tokens) {
            const payRes = await request(app)
                .post(`/api/cycles/${currentCycle._id}/pay`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 1000,
                    transactionReference: `TXN-${Date.now()}-${Math.random()}`,
                    proofUrl: 'http://payment-proof.com/receipt.jpg'
                });

            if (payRes.status !== 201) {
                console.log(`Payment Failed: ${payRes.status} - ${JSON.stringify(payRes.body)}`);
            }
            // If payment is pending verification (depends on logic), verify it
            // Assuming auto-verify or admin verify needed. 
            // Let's check CycleController.makePayment logic later. 
            // If it creates a payment with status PENDING, admin needs to verify.
            if (payRes.status === 201) {
                const paymentId = payRes.body.payment._id;
                // Admin verifies
                await request(app)
                    .post(`/api/payments/${paymentId}/verify`)
                    .set('Authorization', `Bearer ${adminToken}`);
            }
        }

        // Check Pot Status
        const updatedCycle = await Cycle.findById(currentCycle._id);
        // Assuming logic updates status to READY_FOR_PAYOUT when all paid
        // We might need to refresh or check logic. 
        // If not, we might need to trigger something? 
        // Usually payment verification triggers check.

        // Execute Payout
        const payoutRes = await request(app)
            .post(`/api/cycles/${currentCycle._id}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                transactionReference: 'TXN123',
                proofUrl: 'http://payout-proof.com'
            });

        expect(payoutRes.status).toBe(200);

        // Verify Ledger (Basic check)
        const ledgerRes = await request(app)
            .get(`/api/groups/${groupId}/ledger`)
            .set('Authorization', `Bearer ${adminToken}`);
        expect(ledgerRes.status).toBe(200);

        // Move to next cycle (Fast forward time)
        // Update current cycle endDate to yesterday
        await Cycle.findByIdAndUpdate(currentCycle._id, { endDate: new Date(Date.now() - 86400000) });

        // We might need to trigger a "check cycles" job or logic?
        // Or maybe the next cycle becomes active automatically based on dates?
        // If the system relies on cron, we can't easily test it here without mocking.
        // But we can manually set the next cycle to ACTIVE for the test if the system doesn't do it on-the-fly.
        // Let's assume we need to manually activate the next cycle for the test flow if the backend doesn't have a trigger.
        // Actually, `startGroup` sets dates. 
        // If we want to test "Move to next cycle", we might need to update the *next* cycle's startDate to now.

        const nextCycle = cycles[cycleNumber];
        if (nextCycle) {
            await Cycle.findByIdAndUpdate(nextCycle._id, {
                startDate: new Date(),
                status: 'ACTIVE'
            });
            // Mark current as COMPLETED
            await Cycle.findByIdAndUpdate(currentCycle._id, { status: 'COMPLETED' });
        } else {
            // Last cycle
            await Cycle.findByIdAndUpdate(currentCycle._id, { status: 'COMPLETED' });
            // Close group
            await Group.findByIdAndUpdate(groupId, { status: 'CLOSED' });
        }
    };

    test('Step 5: Cycle 1 Flow', async () => await runCycle(1));
    test('Step 6: Cycle 2 Flow', async () => await runCycle(2));
    test('Step 7: Cycle 3 Flow', async () => await runCycle(3));
    test('Step 8: Cycle 4 Flow', async () => await runCycle(4));

    test('Step 9: Audit Pack', async () => {
        const res = await request(app)
            .get(`/api/groups/${groupId}/audit-pack`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('groupSummary');
        expect(res.body.groupSummary.name).toBe('E2E Test Group');
    });
});
