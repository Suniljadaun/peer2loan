const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Member = require('../backend/models/Member');

describe('Feature Verification - Member Lifecycle', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Lifecycle Admin', email: 'life_admin@test.com', password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member (Potential)
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Lifecycle Member', email: 'life_member@test.com', password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Lifecycle Group',
                contributionAmount: 1000,
                totalCycles: 5
            });
        groupId = groupRes.body._id;
    });

    test('should generate valid invite link', async () => {
        const res = await request(app)
            .post(`/api/groups/${groupId}/invite`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('inviteUrl');
        expect(res.body).toHaveProperty('inviteToken');

        // Verify token in DB
        const group = await Group.findById(groupId);
        expect(group.inviteToken).toBe(res.body.inviteToken);
        expect(group.inviteTokenExpiresAt).toBeDefined();
    });

    test('should allow member to join via valid token', async () => {
        // Generate Token
        const inviteRes = await request(app)
            .post(`/api/groups/${groupId}/invite`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(inviteRes.status).toBe(200);
        const token = inviteRes.body.inviteToken;
        console.log(`TEST: Generated Invite Token: ${token}`);

        // Join
        const joinRes = await request(app)
            .post(`/api/groups/join/${token}`)
            .set('Authorization', `Bearer ${memberToken}`);

        expect(joinRes.status).toBe(200);
        expect(joinRes.body.message).toMatch(/successfully joined/i);

        // Verify membership
        const group = await Group.findById(groupId);
        expect(group.members.map(m => m.toString())).toContain(memberUser._id);
    });

    test('should reject invalid invite token', async () => {
        const joinRes = await request(app)
            .post(`/api/groups/join/INVALID_TOKEN_123`)
            .set('Authorization', `Bearer ${memberToken}`);

        expect(joinRes.status).toBe(404);
        expect(joinRes.body.error).toMatch(/invalid/i);
    });

    test('should reject expired invite token', async () => {
        // Manually set expired token
        const group = await Group.findById(groupId);
        group.inviteToken = 'EXPIRED_TOKEN';
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 1);
        group.inviteTokenExpiresAt = pastDate;
        await group.save();

        const joinRes = await request(app)
            .post(`/api/groups/join/EXPIRED_TOKEN`)
            .set('Authorization', `Bearer ${memberToken}`);

        expect(joinRes.status).toBe(400);
        expect(joinRes.body.error).toMatch(/expired/i);
    });

    test('should prevent duplicate joining', async () => {
        // Generate Token
        const inviteRes = await request(app)
            .post(`/api/groups/${groupId}/invite`)
            .set('Authorization', `Bearer ${adminToken}`);
        const token = inviteRes.body.inviteToken;

        // Join First Time
        await request(app)
            .post(`/api/groups/join/${token}`)
            .set('Authorization', `Bearer ${memberToken}`);

        // Join Second Time
        const joinRes = await request(app)
            .post(`/api/groups/join/${token}`)
            .set('Authorization', `Bearer ${memberToken}`);

        expect(joinRes.status).toBe(400);
        expect(joinRes.body.error).toMatch(/already a member/i);
    });
});
