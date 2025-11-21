const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');

describe('Feature Verification - Group Closure', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Closure Admin', email: `closure_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Closure Member', email: `closure_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Closure Group',
                contributionAmount: 1000,
                totalCycles: 1
            });
        groupId = groupRes.body._id;

        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Start Group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);
    });

    test('should auto-close group after last cycle completes', async () => {
        const cycles = await Cycle.find({ groupId });
        const cycleId = cycles[0]._id;

        // Pay (Member)
        const payResMember = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/payments/${payResMember.body.payment._id}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        // Pay (Admin)
        const payResAdmin = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 1000, method: 'CASH' });

        await request(app)
            .post(`/api/payments/${payResAdmin.body.payment._id}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        // Payout
        await request(app)
            .post(`/api/cycles/${cycleId}/payout`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ amount: 2000, recipientId: adminUser._id });

        // Check Group Status
        const group = await Group.findById(groupId);
        expect(group.status).toBe('CLOSED');
    });

    test('should allow admin to retrieve audit pack', async () => {
        // Manually complete group
        await Group.findByIdAndUpdate(groupId, { status: 'CLOSED' });

        const res = await request(app)
            .get(`/api/groups/${groupId}/audit-pack`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.groupSummary).toBeTruthy();
        expect(res.body.auditLogs).toBeTruthy();
    });
});
