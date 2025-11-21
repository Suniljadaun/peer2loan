const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');

describe('API Tests - Member Invite & Activation', () => {
    let adminUser, member2, member3, newUser;
    let groupId, inviteToken;

    beforeEach(async () => {
        // Create admin user
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });

        expect(adminResponse.status).toBe(201);
        adminUser = adminResponse.body.user || adminResponse.body;

        // Create existing members
        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
        expect(m2Response.status).toBe(201);
        member2 = m2Response.body.user || m2Response.body;

        const m3Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Three', email: 'member3@test.com', password: 'pass123' });
        expect(m3Response.status).toBe(201);
        member3 = m3Response.body.user || m3Response.body;

        // Create a new user who will be invited
        const newUserResponse = await request(app)
            .post('/api/register')
            .send({ name: 'New Invitee', email: 'invitee@test.com', password: 'pass123' });
        expect(newUserResponse.status).toBe(201);
        newUser = newUserResponse.body.user || newUserResponse.body;

        // Create a test group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Invite Test Group',
                contributionAmount: 1000,
                totalCycles: 3
            });

        expect(groupResponse.status).toBe(201);
        groupId = groupResponse.body._id;
    });

    describe('✅ POST /groups/:id/invite - Invite Generation', () => {
        test('should send invite & create invite token', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('inviteToken');
            expect(response.body).toHaveProperty('inviteUrl');
            expect(response.body.inviteToken).toBeDefined();
            expect(typeof response.body.inviteToken).toBe('string');
            expect(response.body.inviteToken.length).toBeGreaterThan(10);

            inviteToken = response.body.inviteToken;
        });

        test('should validate token inserted into groups collection', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);

            // Verify token in database
            const group = await Group.findById(groupId);
            expect(group.inviteToken).toBe(response.body.inviteToken);
            expect(group.inviteToken).toBeDefined();
        });

        test('should set token expiry date (7 days from now)', async () => {
            const beforeTime = new Date();

            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);

            // Verify expiry in database
            const group = await Group.findById(groupId);
            expect(group.inviteTokenExpiresAt).toBeDefined();

            // Check expiry is approximately 7 days from now
            const expiryDate = new Date(group.inviteTokenExpiresAt);
            const expectedExpiry = new Date(beforeTime);
            expectedExpiry.setDate(expectedExpiry.getDate() + 7);

            // Allow 5 second tolerance for test execution time
            const timeDiff = Math.abs(expiryDate - expectedExpiry);
            expect(timeDiff).toBeLessThan(5000);
        });

        test('should return invite URL in response', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);
            expect(response.body.inviteUrl).toBeDefined();
            expect(response.body.inviteUrl).toContain(response.body.inviteToken);
            expect(response.body.inviteUrl).toMatch(/join/);
        });

        test('should reuse existing token if already generated', async () => {
            // First invite generation
            const response1 = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response1.status).toBe(200);
            const token1 = response1.body.inviteToken;

            // Second invite generation (should return same token)
            const response2 = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response2.status).toBe(200);
            expect(response2.body.inviteToken).toBe(token1);
        });

        test('should return 401 when generating invite without authentication', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`);

            expect(response.status).toBe(401);
        });

        test('should return 403 when non-admin tries to generate invite', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', member2._id);

            expect(response.status).toBe(403);
            expect(response.body.error).toMatch(/admin/i);
        });

        test('should return 404 for non-existent group', async () => {
            const fakeGroupId = new mongoose.Types.ObjectId();

            const response = await request(app)
                .post(`/api/groups/${fakeGroupId}/invite`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(404);
        });
    });

    describe('✅ POST /groups/join/:token - Accept Invite', () => {
        beforeEach(async () => {
            // Generate invite token for tests
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            inviteToken = inviteResponse.body.inviteToken;
        });

        test('should accept valid invite and add member to group', async () => {
            const response = await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(200);
            expect(response.body.message).toMatch(/successfully joined/i);
            expect(response.body.group).toBeDefined();
        });

        test('should add member to group.members array in DB', async () => {
            await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', newUser._id);

            // Verify in database
            const group = await Group.findById(groupId);
            const memberIds = group.members.map(m => m.toString());
            expect(memberIds).toContain(newUser._id);
        });

        test('should add group to member.groups array in DB', async () => {
            await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', newUser._id);

            // Verify in database
            const member = await Member.findById(newUser._id);
            const groupIds = member.groups.map(g => g.toString());
            expect(groupIds).toContain(groupId);
        });

        test('should return 401 when joining without authentication', async () => {
            const response = await request(app)
                .post(`/api/groups/join/${inviteToken}`);

            expect(response.status).toBe(401);
        });
    });

    describe('❌ Invalid Token Handling', () => {
        test('should return 404 for invalid token', async () => {
            const invalidToken = 'this-is-not-a-valid-token-12345';

            const response = await request(app)
                .post(`/api/groups/join/${invalidToken}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(404);
            expect(response.body.error).toMatch(/invalid/i);
        });

        test('should return 404 for non-existent token', async () => {
            const nonExistentToken = 'abcdefghijklmnopqrstuvwxyz';

            const response = await request(app)
                .post(`/api/groups/join/${nonExistentToken}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(404);
        });
    });

    describe('❌ Expired Token Handling', () => {
        test('should return 400 for expired token', async () => {
            // Generate invite token
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            // Manually expire the token in database
            const group = await Group.findById(groupId);
            group.inviteTokenExpiresAt = new Date(Date.now() - 86400000); // 1 day ago
            await group.save();

            // Attempt to join with expired token
            const response = await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/expired/i);
        });

        test('should not add member to group with expired token', async () => {
            // Generate and expire token
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            const group = await Group.findById(groupId);
            group.inviteTokenExpiresAt = new Date(Date.now() - 1000);
            await group.save();

            // Try to join
            await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            // Verify member NOT added
            const updatedGroup = await Group.findById(groupId);
            const memberIds = updatedGroup.members.map(m => m.toString());
            expect(memberIds).not.toContain(newUser._id);
        });
    });

    describe('❌ Token Reuse Prevention', () => {
        beforeEach(async () => {
            // Generate invite and join once
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            inviteToken = inviteResponse.body.inviteToken;

            // First join (successful)
            await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', newUser._id);
        });

        test('should return 400 when same member tries to join again', async () => {
            // Second attempt by same user
            const response = await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/already a member/i);
        });

        test('should allow different member to use same token', async () => {
            // Different user can still use the token
            const response = await request(app)
                .post(`/api/groups/join/${inviteToken}`)
                .set('x-user-id', member2._id);

            expect(response.status).toBe(200);
        });
    });

    describe('❌ Group Status Validation', () => {
        test('should return 400 when joining COMPLETED group', async () => {
            // Generate invite
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            // Mark group as COMPLETED
            await Group.findByIdAndUpdate(groupId, { status: 'COMPLETED' });

            // Try to join
            const response = await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/no longer accepting/i);
        });

        test('should return 400 when joining ARCHIVED group', async () => {
            // Generate invite
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            // Mark group as ARCHIVED
            await Group.findByIdAndUpdate(groupId, { status: 'ARCHIVED' });

            // Try to join
            const response = await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/no longer accepting/i);
        });

        test('should allow joining PLANNING group', async () => {
            // Generate invite
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            // Group is already in PLANNING status by default
            const response = await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(200);
        });

        test('should allow joining ACTIVE group', async () => {
            // Add members and start group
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

            // Generate invite after group is active
            const inviteResponse = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            const token = inviteResponse.body.inviteToken;

            // Try to join active group
            const response = await request(app)
                .post(`/api/groups/join/${token}`)
                .set('x-user-id', newUser._id);

            expect(response.status).toBe(200);
        });
    });

    describe('🔍 Token Validation in Database', () => {
        test('should verify token format and uniqueness', async () => {
            const response1 = await request(app)
                .post(`/api/groups/${groupId}/invite`)
                .set('x-user-id', adminUser._id);

            // Create another group
            const group2Response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Second Group',
                    contributionAmount: 2000,
                    totalCycles: 4
                });

            const group2Id = group2Response.body._id;

            const response2 = await request(app)
                .post(`/api/groups/${group2Id}/invite`)
                .set('x-user-id', adminUser._id);

            // Tokens should be different
            expect(response1.body.inviteToken).not.toBe(response2.body.inviteToken);

            // Both should be valid strings
            expect(typeof response1.body.inviteToken).toBe('string');
            expect(typeof response2.body.inviteToken).toBe('string');
        });

        test('should verify inviteToken index exists', async () => {
            const indexes = await Group.collection.getIndexes();

            const hasInviteTokenIndex = Object.keys(indexes).some(key => {
                return indexes[key].some(field => field[0] === 'inviteToken');
            });

            expect(hasInviteTokenIndex).toBe(true);
        });
    });
});
