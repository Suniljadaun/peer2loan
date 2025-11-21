const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Dispute = require('../backend/models/Dispute');

describe('Feature Verification - Dispute Handling', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Dispute Admin', email: `dispute_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Dispute Member', email: `dispute_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Dispute Group',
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

    test('should allow member to raise a dispute', async () => {
        const res = await request(app)
            .post('/api/disputes')
            .set('Authorization', `Bearer ${memberToken}`)
            .send({
                groupId,
                targetId: new mongoose.Types.ObjectId(), // Random ID
                targetModel: 'Cycle',
                reason: 'Unfair rules'
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('OPEN');
        expect(res.body.reason).toBe('Unfair rules');

        // Verify in DB
        const dispute = await Dispute.findById(res.body._id);
        expect(dispute).toBeTruthy();
    });

    test('should allow admin to resolve a dispute', async () => {
        // Create Dispute
        const dispute = await Dispute.create({
            groupId,
            memberId: memberUser._id,
            targetId: new mongoose.Types.ObjectId(),
            targetModel: 'Cycle',
            reason: 'Test Dispute',
            status: 'OPEN'
        });

        // Resolve Dispute
        const res = await request(app)
            .post(`/api/disputes/${dispute._id}/resolve`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                status: 'RESOLVED',
                notes: 'Issue addressed'
            });

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('RESOLVED');
        expect(res.body.resolutionNotes).toBe('Issue addressed');
        expect(res.body.resolvedBy).toBe(adminUser._id);
    });

    test('should prevent non-admin from resolving dispute', async () => {
        // Create Dispute
        const dispute = await Dispute.create({
            groupId,
            memberId: memberUser._id,
            targetId: new mongoose.Types.ObjectId(),
            targetModel: 'Cycle',
            reason: 'Test Dispute',
            status: 'OPEN'
        });

        // Attempt Resolve by Member
        const res = await request(app)
            .post(`/api/disputes/${dispute._id}/resolve`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({
                status: 'RESOLVED',
                notes: 'Hacked'
            });

        expect(res.status).toBe(400); // Service throws Error, controller catches and returns 400
        expect(res.body.error).toMatch(/Unauthorized/);
    });
});
