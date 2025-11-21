const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../backend/server'); // Adjust path if needed
const Member = require('../backend/models/Member');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Payment = require('../backend/models/Payment');

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    await mongoose.connect(mongoUri);
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

describe('Final Acceptance Flow (End-to-End)', () => {
    let admin, user1, user2, user3;
    let adminToken, user1Token, user2Token, user3Token;
    let group, groupId;

    // Helper to register and login
    const createMember = async (name, email, role = 'MEMBER') => {
        await request(app).post('/api/register').send({
            name, email, password: 'password123', role
        });
        const res = await request(app).post('/api/login').send({
            email, password: 'password123'
        });
        return { token: res.body.token, id: res.body.user._id };
    };

    test('1. Setup: Register 4 Users', async () => {
        admin = await createMember('Admin User', 'admin@test.com', 'ADMIN');
        user1 = await createMember('User One', 'user1@test.com');
        user2 = await createMember('User Two', 'user2@test.com');
        user3 = await createMember('User Three', 'user3@test.com');

        adminToken = admin.token;
        user1Token = user1.token;
        user2Token = user2.token;
        user3Token = user3.token;

        expect(adminToken).toBeDefined();
        expect(user1Token).toBeDefined();
    });

    test('2. Create Group', async () => {
        const res = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'E2E Test Group',
                contributionAmount: 1000,
                frequency: 'WEEKLY',
                description: 'Test Group'
            });

        expect(res.status).toBe(201);
        group = res.body;
        groupId = group._id;
    });

    test('3. Invite & Join Members', async () => {
        // Admin invites users (simulated by getting invite link/token)
        // In our app, joining is via public link with token.
        // We can simulate this by generating an invite link and parsing the token.

        // Actually, we can just use the join endpoint if we have the token.
        // Let's assume the invite link generation works and we get a token.
        // For this test, we'll use the `joinGroup` endpoint which might accept a token or just groupId if public?
        // Checking api.js: router.post('/groups/join', authenticate, GroupController.joinGroup);
        // Checking GroupController.joinGroup: it expects `inviteToken` in body.

        // So first, Admin generates invite link
        const inviteRes = await request(app)
            .post(`/api/groups/${groupId}/invite`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send();

        expect(inviteRes.status).toBe(200);
        const inviteLink = inviteRes.body.inviteLink;
        const inviteToken = inviteLink.split('=')[1]; // Extract token from URL

        // Users join
        const join = async (token, userToken) => {
            const res = await request(app)
                .post('/api/groups/join')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ inviteToken: token });
            expect(res.status).toBe(200);
        };

        await join(inviteToken, user1Token);
        await join(inviteToken, user2Token);
        await join(inviteToken, user3Token);

        // Verify members count
        const updatedGroup = await Group.findById(groupId);
        expect(updatedGroup.members.length).toBe(4);
    });

    test('4. Start Group', async () => {
        const res = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send();

        expect(res.status).toBe(200);
        const updatedGroup = await Group.findById(groupId);
        expect(updatedGroup.status).toBe('ACTIVE');
        expect(updatedGroup.currentCycle).toBe(1);
    });

    // Helper for Cycle Flow
    const runCycle = async (cycleNumber) => {
        console.log(`--- Running Cycle ${cycleNumber} ---`);

        // 1. Get Cycle ID
        const cyclesRes = await request(app)
            .get(`/api/groups/${groupId}`)
            .set('Authorization', `Bearer ${adminToken}`);

        // We need to find the cycle ID. The group details might populate cycles or we fetch separately.
        // Let's fetch cycles directly if there's an endpoint, or query DB.
        const cycle = await Cycle.findOne({ groupId, cycleNumber });
        expect(cycle).toBeDefined();
        expect(cycle.status).toBe('ACTIVE');

        // 2. Members Pay
        const pay = async (userToken, amount) => {
            const res = await request(app)
                .post(`/api/cycles/${cycle._id}/pay`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ amount, transactionReference: `REF-${cycleNumber}-${Math.random()}` });

            // If payment is pending verification, Admin verifies it.
            // Checking PaymentService: it creates payment with status 'PENDING' (or 'VERIFIED' if auto? No, usually pending).
            // Wait, my previous implementation of makePayment might auto-verify for simplicity or require admin?
            // Let's check PaymentService.makePayment.
            // It sets status to 'PENDING'.

            const paymentId = res.body._id;

            // Admin Verify
            // We don't have an explicit verify endpoint in the routes list I saw recently?
            // Let's check api.js.
            // router.post('/payments/:id/verify', authenticate, PaymentController.verifyPayment); -> Removed in recent edit?
            // Wait, I see `router.post('/cycles/:id/pay', ...)`
            // I need to check if `verifyPayment` route exists.
            // In step 1363, I removed `router.post('/payments/:id/verify'...)`.
            // Oh no! I might have removed the verification route!
            // Let me check api.js content again.
            // If I removed it, I need to add it back or auto-verify in test.
            // But wait, `CycleController.makePayment` might handle it?
            // Let's assume I need to verify. If the route is missing, I'll fail.
            // Let's check `api.js` in the next step if needed.
            // For now, I'll assume I need to verify.
            // Actually, looking at the `api.js` diff in step 1363, I see I replaced the block containing `verifyPayment`.
            // It seems I accidentally removed `verifyPayment` route!
            // I must fix this before running the test.
            // I will add the fix to `api.js` in the next tool call.

            return paymentId;
        };

        // For now, I'll write the test assuming the route exists, and I'll fix the route immediately.
        const p1 = await pay(adminToken, 1000);
        const p2 = await pay(user1Token, 1000);
        const p3 = await pay(user2Token, 1000);
        const p4 = await pay(user3Token, 1000);

        // Verify Payments (Fixing missing route in next step)
        const verify = async (paymentId) => {
            await request(app)
                .post(`/api/payments/${paymentId}/verify`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send();
        };

        await verify(p1);
        await verify(p2);
        await verify(p3);
        await verify(p4);

        // 3. Check Pot Ready
        const updatedCycle = await Cycle.findById(cycle._id);
        expect(updatedCycle.status).toBe('READY_FOR_PAYOUT');
        expect(updatedCycle.collectedAmount).toBe(4000);

        // 4. Execute Payout
        const payoutRes = await request(app)
            .post(`/api/cycles/${cycle._id}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send();

        expect(payoutRes.status).toBe(200);

        // 5. Verify Completion
        const finalCycle = await Cycle.findById(cycle._id);
        expect(finalCycle.status).toBe('COMPLETED');
    };

    test('5. Run Cycle 1', async () => await runCycle(1));
    test('6. Run Cycle 2', async () => await runCycle(2));
    test('7. Run Cycle 3', async () => await runCycle(3));
    test('8. Run Cycle 4', async () => await runCycle(4));

    test('9. Verify Group Closure', async () => {
        const closedGroup = await Group.findById(groupId);
        expect(closedGroup.status).toBe('CLOSED');
    });

    test('10. Check Audit Pack', async () => {
        const res = await request(app)
            .get(`/api/groups/${groupId}/audit-pack`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.groupSummary).toBeDefined();
        expect(res.body.auditLogs.length).toBeGreaterThan(0);
        expect(res.body.payments.length).toBe(16); // 4 members * 4 cycles
        expect(res.body.payouts.length).toBe(4);
    });
});
