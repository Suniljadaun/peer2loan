const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');

describe('Feature Verification - Cycle Management', () => {
    let adminUser, adminToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Cycle Admin', email: 'cycle_admin@test.com', password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Cycle Group',
                contributionAmount: 1000,
                totalCycles: 3,
                cycleDurationDays: 30
            });
        groupId = groupRes.body._id;

        // Add members (needed for start)
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: 'cycle_admin@test.com' }); // Admin is already member, but ensure count matches cycles if needed

        // We need 3 members for 3 cycles usually, but let's see if startGroup enforces it.
        // GroupController.startGroup generates cycles based on totalCycles.
    });

    test('should generate correct number of cycles on start', async () => {
        const res = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.cycles).toHaveLength(3);

        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        expect(cycles).toHaveLength(3);
        expect(cycles[0].status).toBe('ACTIVE');
        expect(cycles[1].status).toBe('UPCOMING');
        expect(cycles[2].status).toBe('UPCOMING');
    });

    test('should calculate correct dates for cycles', async () => {
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

        const c1Start = new Date(cycles[0].startDate);
        const c1End = new Date(cycles[0].endDate);
        const c2Start = new Date(cycles[1].startDate);

        // Check duration (approximate due to execution time)
        const duration = (c1End - c1Start) / (1000 * 60 * 60 * 24);
        expect(Math.round(duration)).toBe(30);

        // Check continuity
        expect(c2Start.toISOString()).toBe(c1End.toISOString());
    });

    test('should prevent starting an already active group', async () => {
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const res = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/already started/i);
    });

    test('should enforce admin only for start', async () => {
        // Register another user
        const userRes = await request(app)
            .post('/api/register')
            .send({ name: 'Random User', email: 'random@test.com', password: 'password123' });
        const userToken = userRes.body.token;

        const res = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${userToken}`);

        expect(res.status).toBe(403);
    });
});
