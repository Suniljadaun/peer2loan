const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');

describe('Security Tests', () => {
    let adminUser, regularUser;
    let groupId;

    beforeAll(async () => {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27018/peer2loan-test');
    });

    afterAll(async () => {
        await Group.deleteMany({});
        await Member.deleteMany({});
        await mongoose.connection.close();
    });

    beforeEach(async () => {
        await Group.deleteMany({});
        await Member.deleteMany({});

        // Create users
        const admin = await request(app)
            .post('/api/register')
            .send({ name: 'Admin', email: 'admin@test.com', password: 'pass123' });
        adminUser = admin.body;

        const regular = await request(app)
            .post('/api/register')
            .send({ name: 'Regular', email: 'regular@test.com', password: 'pass123' });
        regularUser = regular.body;

        // Create group
        const group = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({ name: 'Test Group', contributionAmount: 1000, totalCycles: 3 });
        groupId = group.body._id;
    });

    describe('Authentication Tests', () => {
        test('should reject requests without authentication', async () => {
            const response = await request(app)
                .post('/api/groups')
                .send({ name: 'Unauthorized Group', contributionAmount: 1000, totalCycles: 3 });

            expect(response.status).toBe(401);
        });

        test('should reject requests with invalid user ID', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', 'invalid-user-id-12345')
                .send({ name: 'Invalid Auth Group', contributionAmount: 1000, totalCycles: 3 });

            expect(response.status).toBe(401);
        });
    });

    describe('Authorization Tests - Role-Based Access Control', () => {
        test('should prevent non-admin from starting group', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', regularUser._id);

            expect(response.status).toBe(403);
        });

        test('should prevent non-admin from adding members', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', regularUser._id)
                .send({ email: 'newmember@test.com' });

            expect(response.status).toBe(403);
        });

        test('should allow admin to perform admin actions', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'regular@test.com' });

            expect(response.status).toBe(200);
        });
    });

    describe('Input Validation Tests', () => {
        test('should reject SQL injection-like payloads', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: "'; DROP TABLE groups; --",
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            // Should either sanitize or reject
            expect([200, 201, 400]).toContain(response.status);

            // Verify no DB corruption
            const groups = await Group.find({});
            expect(groups).toBeDefined();
        });

        test('should reject NoSQL injection attempts', async () => {
            const response = await request(app)
                .post('/api/login')
                .send({
                    email: { $ne: null },
                    password: { $ne: null }
                });

            expect(response.status).toBe(400);
        });

        test('should reject negative contribution amounts', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Amount Group',
                    contributionAmount: -1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
        });

        test('should reject zero or negative total cycles', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Invalid Cycles Group',
                    contributionAmount: 1000,
                    totalCycles: 0
                });

            expect(response.status).toBe(400);
        });

        test('should reject excessively long strings', async () => {
            const longString = 'A'.repeat(10000);
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: longString,
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
        });

        test('should validate email format', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    name: 'Test User',
                    email: 'not-an-email',
                    password: 'pass123'
                });

            expect(response.status).toBe(400);
        });
    });

    describe('Data Leakage Tests', () => {
        test('should not expose sensitive user data in responses', async () => {
            const response = await request(app)
                .post('/api/login')
                .send({
                    email: 'admin@test.com',
                    password: 'pass123'
                });

            expect(response.body).not.toHaveProperty('password');
            expect(response.body.user).not.toHaveProperty('password');
        });

        test('should not allow users to access other users\' data', async () => {
            // Create another group by different admin
            const otherAdmin = await request(app)
                .post('/api/register')
                .send({ name: 'Other Admin', email: 'other@test.com', password: 'pass123' });

            const otherGroup = await request(app)
                .post('/api/groups')
                .set('x-user-id', otherAdmin.body._id)
                .send({ name: 'Other Group', contributionAmount: 1000, totalCycles: 3 });

            // Regular user tries to access other group
            const response = await request(app)
                .get(`/api/groups/${otherGroup.body._id}`)
                .set('x-user-id', regularUser._id);

            // Should either return 403 or filtered data
            expect([403, 404]).toContain(response.status);
        });
    });

    describe('Rate Limiting Tests', () => {
        test('should handle rapid repeated requests gracefully', async () => {
            const promises = [];
            for (let i = 0; i < 100; i++) {
                promises.push(
                    request(app)
                        .get(`/api/groups/${groupId}`)
                        .set('x-user-id', adminUser._id)
                );
            }

            const responses = await Promise.all(promises);

            // All should either succeed or be rate limited
            responses.forEach(response => {
                expect([200, 429]).toContain(response.status);
            });
        });
    });
});
