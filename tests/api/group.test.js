const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Payment = require('../../backend/models/Payment');

describe('API Tests - Group Lifecycle', () => {
    let adminUser, member2, member3;
    let groupId;

    beforeEach(async () => {
        // Create test users
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });

        if (adminResponse.status !== 201) {
            console.error('Admin registration failed:', adminResponse.body);
        }
        expect(adminResponse.status).toBe(201);
        adminUser = adminResponse.body;

        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
        expect(m2Response.status).toBe(201);
        member2 = m2Response.body;

        const m3Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Three', email: 'member3@test.com', password: 'pass123' });
        expect(m3Response.status).toBe(201);
        member3 = m3Response.body;
    });

    describe('POST /api/groups - Create Group', () => {
        test('should create group with valid data', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Test ChitFund',
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(201);
            expect(response.body).toHaveProperty('_id');
            expect(response.body.name).toBe('Test ChitFund');
            expect(response.body.status).toBe('PLANNING');
            expect(response.body.adminId).toBe(adminUser._id);

            groupId = response.body._id;
        });

        test('should reject group with invalid data', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: '',
                    contributionAmount: -100,
                    totalCycles: 0
                });

            expect(response.status).toBe(400);
        });

        test('should reject group creation without authentication', async () => {
            const response = await request(app)
                .post('/api/groups')
                .send({
                    name: 'Test Group',
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(401);
        });
    });

    describe('POST /api/groups/:id/members - Add Members', () => {
        beforeEach(async () => {
            const group = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Test Group',
                    contributionAmount: 1000,
                    totalCycles: 3
                });
            groupId = group.body._id;
        });

        test('should add member by email', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member2@test.com' });

            expect(response.status).toBe(200);
            expect(response.body.members).toContain(member2._id);
        });

        test('should reject adding non-existent member', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'nonexistent@test.com' });

            expect(response.status).toBe(404);
        });

        test('should reject adding member by non-admin', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', member2._id)
                .send({ email: 'member3@test.com' });

            expect(response.status).toBe(403);
        });
    });

    describe('POST /api/groups/:id/start - Start Group', () => {
        beforeEach(async () => {
            const group = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Test Group',
                    contributionAmount: 1000,
                    totalCycles: 3
                });
            groupId = group.body._id;

            // Add members
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member2@test.com' });

            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member3@test.com' });
        });

        test('should start group and generate cycles', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);

            // Verify cycles were created
            const cycles = await Cycle.find({ groupId });
            expect(cycles.length).toBe(3);
            expect(cycles[0].status).toBe('ACTIVE');
            expect(cycles[1].status).toBe('UPCOMING');
        });

        test('should reject starting group by non-admin', async () => {
            const response = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', member2._id);

            expect(response.status).toBe(403);
        });
    });
});
