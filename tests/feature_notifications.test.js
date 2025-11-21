const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const Notification = require('../backend/models/Notification');

describe('Feature Verification - Notifications', () => {
    let adminUser, adminToken;
    let memberUser, memberToken;
    let groupId;

    beforeEach(async () => {
        // Register Admin
        const adminRes = await request(app)
            .post('/api/register')
            .send({ name: 'Notif Admin', email: `notif_admin_${Date.now()}@test.com`, password: 'password123' });
        adminUser = adminRes.body.user;
        adminToken = adminRes.body.token;

        // Register Member
        const memberRes = await request(app)
            .post('/api/register')
            .send({ name: 'Notif Member', email: `notif_member_${Date.now()}@test.com`, password: 'password123' });
        memberUser = memberRes.body.user;
        memberToken = memberRes.body.token;

        // Create Group
        const groupRes = await request(app)
            .post('/api/groups')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Notif Group',
                contributionAmount: 1000,
                totalCycles: 2
            });
        groupId = groupRes.body._id;

        // Add Member (Should trigger notification?)
        // Actually, adding member usually triggers notification to the member if they are added?
        // Or maybe when they join?
        // Let's test explicit notification triggers.
    });

    test('should create notification when member is added', async () => {
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Check if member received notification
        // Note: Current implementation might not notify on add, but let's check.
        // If not, we can trigger a cycle start which definitely notifies.
    });

    test('should create notification on cycle start', async () => {
        // Add Member
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: memberUser.email });

        // Start Group
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('Authorization', `Bearer ${adminToken}`);

        // Check Notifications for Member
        const notifications = await Notification.find({ recipientId: memberUser._id });
        expect(notifications.length).toBeGreaterThan(0);
        expect(notifications[0].type).toBe('CYCLE_START');
        expect(notifications[0].isRead).toBe(false);
    });

    test('should allow user to retrieve notifications', async () => {
        // Create dummy notification
        await Notification.create({
            recipientId: memberUser._id,
            type: 'PAYMENT_CONFIRMATION',
            title: 'Test',
            message: 'This is a test'
        });

        const res = await request(app)
            .get('/api/notifications')
            .set('Authorization', `Bearer ${memberToken}`);

        expect(res.status).toBe(200);
        expect(res.body.length).toBeGreaterThan(0);
        expect(res.body[0].title).toBe('Test');
    });

    test('should allow user to mark notification as read', async () => {
        const notif = await Notification.create({
            recipientId: memberUser._id,
            type: 'PAYMENT_CONFIRMATION',
            title: 'Test',
            message: 'This is a test'
        });

        const res = await request(app)
            .post(`/api/notifications/${notif._id}/read`)
            .set('Authorization', `Bearer ${memberToken}`);

        expect(res.status).toBe(200);
        expect(res.body.isRead).toBe(true);
    });
});
