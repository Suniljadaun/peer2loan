const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');

describe('Feature Verification - Reporting', () => {
    let adminUser, adminToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Report Admin', email: `report_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Report Group',
                contributionAmount: 1000,
                totalCycles: 2
            });
        groupId = groupRes.body._id;
    });

    test('should export group data as CSV', async () => {
        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: 'report_member@test.com' }); // Just adding, no need to register full user for this check if not strict

        // Start Group to generate cycles
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const res = await request(app)
            .get(`/api/groups/${groupId}/export/csv`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.header['content-type']).toMatch(/text\/csv/);
        // Expect Cycle data rows
        expect(res.text).toContain('Cycle,');
    });

    test('should export group schedule as iCal', async () => {
        // Start group to generate schedule
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        const res = await request(app)
            .get(`/api/groups/${groupId}/export/ical`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.header['content-type']).toMatch(/text\/calendar/);
        expect(res.text).toContain('BEGIN:VCALENDAR');
        expect(res.text).toContain('SUMMARY:Cycle 1 Starts');
    });
});
