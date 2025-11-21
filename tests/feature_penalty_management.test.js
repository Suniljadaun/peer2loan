const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Penalty = require('../backend/models/Penalty');

describe('Feature Verification - Penalty Management', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId, cycleId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Penalty Admin', email: `penalty_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Penalty Member', email: `penalty_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group with Penalty Rules
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Penalty Group',
                contributionAmount: 1000,
                totalCycles: 2,
                rules: {
                    penaltyType: 'FIXED',
                    penaltyRate: 50, // 50 Rs fixed penalty
                    gracePeriodDays: 0 // No grace period for easier testing
                }
            });
        groupId = groupRes.body._id;

        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Start Group
        const startRes = await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);
        cycleId = startRes.body.cycles[0]._id;
    });

    test('should apply penalty for late payment', async () => {
        // Manually update cycle endDate to the past
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        await Cycle.findByIdAndUpdate(cycleId, { endDate: yesterday });

        // Make Payment (Late)
        const payRes = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });

        expect(payRes.status).toBe(201);
        expect(payRes.body.isLate).toBe(true);

        // Verify Penalty Created
        const penalty = await Penalty.findOne({ cycleId, memberId: memberUser._id });
        expect(penalty).toBeTruthy();
        expect(penalty.amount).toBe(50);
        expect(penalty.status).toBe('PENDING');
    });

    test('should allow admin to waive penalty', async () => {
        // Create Penalty manually or via late payment
        const penalty = await Penalty.create({
            groupId,
            cycleId,
            memberId: memberUser._id,
            amount: 50,
            reason: 'LATE_PAYMENT',
            status: 'PENDING'
        });

        // Waive Penalty
        const res = await request(app)
            .post(`/api/penalties/${penalty._id}/waive`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({});

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('WAIVED');

        // Verify in DB
        const updatedPenalty = await Penalty.findById(penalty._id);
        expect(updatedPenalty.status).toBe('WAIVED');
    });
});
