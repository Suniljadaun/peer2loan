const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Cycle = require('../backend/models/Cycle');

describe('Feature Verification - Turn Reassignment', () => {
    let adminUser, adminToken;
    let member1User, member1Token;
    let member2User, member2Token;
    let groupId;
    let cycle1Id, cycle2Id, cycle3Id;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Turn Admin', email: `turn_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Members
        const member1Res = await request(app)
            .post('/api/register')
            .send({ name: 'Turn Member 1', email: `turn_m1_${Date.now()}@test.com`, password: 'password123' });
        member1User = member1Res.body.user;
        member1Token = member1Res.body.token;

        const member2Res = await request(app)
            .post('/api/register')
            .send({ name: 'Turn Member 2', email: `turn_m2_${Date.now()}@test.com`, password: 'password123' });
        member2User = member2Res.body.user;
        member2Token = member2Res.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Turn Swap Group',
                contributionAmount: 1000,
                totalCycles: 3
            });
        groupId = groupRes.body._id;

        // Add Members
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: member1User.email });

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: member2User.email });

        // Start Group (generates cycles)
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        // Get cycle IDs
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        cycle1Id = cycles[0]._id;
        cycle2Id = cycles[1]._id;
        cycle3Id = cycles[2]._id;
    });

    test('should allow admin to swap turns between upcoming cycles', async () => {
        // Get original recipients
        const cycle2Before = await Cycle.findById(cycle2Id);
        const cycle3Before = await Cycle.findById(cycle3Id);
        const recipient2Original = cycle2Before.payoutRecipient.toString();
        const recipient3Original = cycle3Before.payoutRecipient.toString();

        // Swap turns
        const res = await request(app)
            .post('/api/cycles/swap-turns')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                cycleId1: cycle2Id.toString(),
                cycleId2: cycle3Id.toString()
            });

        expect(res.status).toBe(200);
        expect(res.body.cycle1).toBeTruthy();
        expect(res.body.cycle2).toBeTruthy();

        // Verify swap occurred
        const cycle2After = await Cycle.findById(cycle2Id);
        const cycle3After = await Cycle.findById(cycle3Id);

        expect(cycle2After.payoutRecipient.toString()).toBe(recipient3Original);
        expect(cycle3After.payoutRecipient.toString()).toBe(recipient2Original);
    });

    test('should prevent non-admin from swapping turns', async () => {
        const res = await request(app)
            .post('/api/cycles/swap-turns')
            .set('Authorization', `Bearer ${member1Token}`)
            .send({
                cycleId1: cycle2Id.toString(),
                cycleId2: cycle3Id.toString()
            });

        expect(res.status).toBe(403);
        expect(res.body.error).toMatch(/admin/i);
    });

    test('should reject swap of non-UPCOMING cycles', async () => {
        // Cycle 1 is ACTIVE after group start
        const res = await request(app)
            .post('/api/cycles/swap-turns')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                cycleId1: cycle1Id.toString(),
                cycleId2: cycle2Id.toString()
            });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/UPCOMING/i);
    });

    test('should reject swap of cycles from different groups', async () => {
        // Create another group
        const group2Res = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Different Group',
                contributionAmount: 500,
                totalCycles: 2
            });

        await request(app)
            .post(`/api/groups/${group2Res.body._id}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const cycles2 = await Cycle.find({ groupId: group2Res.body._id });

        const res = await request(app)
            .post('/api/cycles/swap-turns')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                cycleId1: cycle2Id.toString(),
                cycleId2: cycles2[0]._id.toString()
            });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/same group/i);
    });
});
