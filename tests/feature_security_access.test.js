const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const jwt = require('jsonwebtoken');

describe('Feature Verification - Security & Access Control', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Security Admin', email: `sec_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Security Member', email: `sec_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Security Group',
                contributionAmount: 1000,
                totalCycles: 2
            });
        groupId = groupRes.body._id;

        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });
    });

    describe('Role-Based Access Control', () => {
        test('should prevent non-admin from starting group', async () => {
            const res = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('Authorization', `Bearer ${memberToken}`);

            expect(res.status).toBe(403);
            expect(res.body.error).toMatch(/admin/i);
        });

        test('should prevent non-admin from adding members', async () => {
            const res = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('Authorization', `Bearer ${memberToken}`)
                .send({ email: 'newmember@test.com' });

            expect(res.status).toBe(403);
            expect(res.body.error).toMatch(/admin/i);
        });

        test('should allow admin to start group', async () => {
            const res = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.status).toBe(200);
        });
    });

    describe('Token Validation', () => {
        test('should reject request without token', async () => {
            const res = await request(app)
                .get('/api/profile');

            expect(res.status).toBe(401);
        });

        test('should reject invalid token', async () => {
            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', 'Bearer invalid_token_here');

            expect(res.status).toBe(401);
        });

        test('should reject expired token', async () => {
            // Create an expired token
            const expiredToken = jwt.sign(
                { userId: adminUser._id },
                process.env.JWT_SECRET || 'test_secret',
                { expiresIn: '-1h' }
            );

            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${expiredToken}`);

            expect(res.status).toBe(401);
        });

        test('should accept valid token', async () => {
            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.status).toBe(200);
            expect(res.body._id).toBe(adminUser._id);
        });
    });

    describe('Input Sanitization', () => {
        test('should reject group with empty name', async () => {
            const res = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: '',
                    contributionAmount: 1000,
                    totalCycles: 2
                });

            expect(res.status).toBe(400);
            expect(res.body.error).toMatch(/name/i);
        });

        test('should reject group with negative contribution', async () => {
            const res = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: 'Test Group',
                    contributionAmount: -1000,
                    totalCycles: 2
                });

            expect(res.status).toBe(400);
            expect(res.body.error).toMatch(/contribution/i);
        });

        test('should reject group with invalid cycles', async () => {
            const res = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: 'Test Group',
                    contributionAmount: 1000,
                    totalCycles: 0
                });

            expect(res.status).toBe(400);
            expect(res.body.error).toMatch(/cycle/i);
        });

        test('should reject excessively long group name', async () => {
            const longName = 'A'.repeat(201);
            const res = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: longName,
                    contributionAmount: 1000,
                    totalCycles: 2
                });

            expect(res.status).toBe(400);
            expect(res.body.error).toMatch(/too long/i);
        });
    });
});
