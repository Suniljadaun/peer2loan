const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Group = require('../backend/models/Group');
const Cycle = require('../backend/models/Cycle');
const Payment = require('../backend/models/Payment');

describe('Feature Verification - Pot Readiness Engine', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId, cycleId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Pot Admin', email: 'pot_admin@test.com', password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const uniqueId = Date.now();
        memberEmail = `pot_member_${uniqueId}@test.com`; // Assign unique email
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Pot Member', email: memberEmail, password: 'password123' });

        if (memberRes.status !== 201) {
            console.log('Member Registration Failed:', memberRes.body);
        }
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group with 50% Quorum for testing
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Pot Group',
                contributionAmount: 1000,
                totalCycles: 2,
                rules: { quorum: 50 } // 50% quorum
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

    test('should update cycle status to READY_FOR_PAYOUT when quorum reached', async () => {
        // Total Expected = 2000 (2 members * 1000)
        // Quorum 50% = 1000

        // Member pays 1000
        const payRes = await request(app)
            .post(`/api/cycles/${cycleId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });
        const paymentId = payRes.body.payment._id;

        // Verify Payment
        await request(app)
            .post(`/api/payments/${paymentId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        // Check Cycle Status
        const cycle = await Cycle.findById(cycleId);
        expect(cycle.collectedAmount).toBe(1000);
        expect(cycle.status).toBe('READY_FOR_PAYOUT');
    });

    test('should NOT update status if quorum NOT reached', async () => {
        // Create Group with 100% Quorum
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Full Quorum Group',
                contributionAmount: 1000,
                totalCycles: 2,
                rules: { quorum: 100 }
            });

        expect(groupRes.status).toBe(201);
        const gId = groupRes.body._id;

        // Add Member
        const addRes = await request(app)
            .post(`/api/groups/${gId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        expect(addRes.status).toBe(200);

        // Start
        const startRes = await request(app)
            .post(`/api/groups/${gId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(startRes.status).toBe(200);
        const cId = startRes.body.cycles[0]._id;

        // Member pays 1000 (Total needed 2000)
        const payRes = await request(app)
            .post(`/api/cycles/${cId}/pay`)
            .set('Authorization', `Bearer ${memberToken}`)
            .send({ amount: 1000, method: 'CASH' });
        const pId = payRes.body.payment._id;

        // Verify
        await request(app)
            .post(`/api/payments/${pId}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'VERIFIED' });

        // Check Cycle Status
        const cycle = await Cycle.findById(cId);
        expect(cycle.collectedAmount).toBe(1000);
        expect(cycle.status).toBe('ACTIVE'); // Not READY_FOR_PAYOUT
    });
});
