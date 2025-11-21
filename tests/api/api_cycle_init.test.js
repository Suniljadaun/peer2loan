const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');
const Notification = require('../../backend/models/Notification');
const CycleService = require('../../backend/services/CycleService');

describe('API Tests - Cycle Initialization', () => {
    let adminUser, member2, member3, regularMember;
    let groupId, cycleId;

    beforeEach(async () => {
        // Create admin user
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });

        adminUser = adminResponse.body.user || adminResponse.body;

        // Create regular members
        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
        member2 = m2Response.body.user || m2Response.body;

        const m3Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Three', email: 'member3@test.com', password: 'pass123' });
        member3 = m3Response.body.user || m3Response.body;

        const regularResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Regular Member', email: 'regular@test.com', password: 'pass123' });
        regularMember = regularResponse.body.user || regularResponse.body;

        // Create a test group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Cycle Initialization Test Group',
                contributionAmount: 1000,
                totalCycles: 3,
                cycleDurationDays: 30
            });

        groupId = groupResponse.body._id;

        // Add members
        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member2.email });

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member3.email });

        // Start group to create cycles
        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        // Get the first UPCOMING cycle for testing
        const cycles = await Cycle.find({ groupId, status: 'UPCOMING' }).sort({ cycleNumber: 1 });
        if (cycles.length > 0) {
            cycleId = cycles[0]._id;
        }
    });

    describe('✅ Auto-Scheduler (Cron/Job)', () => {
        test('should set cycle.status = "ACTIVE" at cycle start date', async () => {
            // Create a cycle with start date in the past
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 1); // Yesterday

            const testCycle = await Cycle.create({
                groupId,
                cycleNumber: 10,
                startDate: pastDate,
                endDate: new Date(Date.now() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: adminUser._id
            });

            // Simulate cron job
            await CycleService.checkAndOpenCycles(groupId);

            // Verify status changed
            const updatedCycle = await Cycle.findById(testCycle._id);
            expect(updatedCycle.status).toBe('ACTIVE');
        });

        test('should not change status for cycles with future start dates', async () => {
            // Create a cycle with start date in the future
            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 5); // 5 days from now

            const testCycle = await Cycle.create({
                groupId,
                cycleNumber: 11,
                startDate: futureDate,
                endDate: new Date(futureDate.getTime() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: adminUser._id
            });

            // Simulate cron job
            await CycleService.checkAndOpenCycles(groupId);

            // Verify status unchanged
            const updatedCycle = await Cycle.findById(testCycle._id);
            expect(updatedCycle.status).toBe('UPCOMING');
        });

        test('should queue notification event "cycle_open_reminder" (CYCLE_START)', async () => {
            // Clear existing notifications
            await Notification.deleteMany({});

            // Create a cycle that should be opened
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 1);

            const testCycle = await Cycle.create({
                groupId,
                cycleNumber: 12,
                startDate: pastDate,
                endDate: new Date(Date.now() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: adminUser._id
            });

            // Simulate cron job
            await CycleService.checkAndOpenCycles(groupId);

            // Verify notifications were created for all group members
            const group = await Group.findById(groupId);
            const notifications = await Notification.find({
                receiverId: { $in: group.members },
                type: 'CYCLE_START'
            });

            // Should have at least one notification per member for this cycle
            expect(notifications.length).toBeGreaterThanOrEqual(group.members.length);

            // Check notification content
            const notification = notifications[0];
            expect(notification.type).toBe('CYCLE_START');
            expect(notification.title).toContain('Started');
            expect(notification.message).toContain('active');
        });

        test('should handle multiple cycles that need opening', async () => {
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 1);

            // Create multiple UPCOMING cycles with past start dates
            const cycle1 = await Cycle.create({
                groupId,
                cycleNumber: 20,
                startDate: pastDate,
                endDate: new Date(Date.now() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: adminUser._id
            });

            const cycle2 = await Cycle.create({
                groupId,
                cycleNumber: 21,
                startDate: pastDate,
                endDate: new Date(Date.now() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: member2._id
            });

            // Run scheduler
            const openedCycles = await CycleService.checkAndOpenCycles(groupId);

            expect(openedCycles.length).toBe(2);

            // Verify both are ACTIVE
            const updated1 = await Cycle.findById(cycle1._id);
            const updated2 = await Cycle.findById(cycle2._id);

            expect(updated1.status).toBe('ACTIVE');
            expect(updated2.status).toBe('ACTIVE');
        });

        test('should log console message when cycle is auto-opened', async () => {
            const consoleSpy = jest.spyOn(console, 'log');

            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 1);

            await Cycle.create({
                groupId,
                cycleNumber: 13,
                startDate: pastDate,
                endDate: new Date(Date.now() + 86400000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: adminUser._id
            });

            await CycleService.checkAndOpenCycles(groupId);

            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining('auto-opened')
            );

            consoleSpy.mockRestore();
        });
    });

    describe('❌ Re-open Call (Accidental)', () => {
        test('should reject re-opening cycle that is already ACTIVE', async () => {
            // Open a cycle first
            const cycle = await Cycle.findById(cycleId);
            cycle.status = 'ACTIVE';
            await cycle.save();

            // Try to open again
            try {
                await CycleService.openCycle(cycleId);
                fail('Should have thrown an error');
            } catch (error) {
                expect(error.message).toMatch(/not in UPCOMING state/i);
            }
        });

        test('should return 400 via API when trying to re-open ACTIVE cycle', async () => {
            // Get an ACTIVE cycle (cycle 1 should be ACTIVE after group start)
            const activeCycle = await Cycle.findOne({ groupId, status: 'ACTIVE' });

            if (!activeCycle) {
                // If no active cycle, create one
                const cycle = await Cycle.findById(cycleId);
                cycle.status = 'ACTIVE';
                await cycle.save();
            }

            const cycleToTest = activeCycle || await Cycle.findById(cycleId);

            const response = await request(app)
                .put(`/api/cycles/${cycleToTest._id}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/not in UPCOMING state/i);
        });

        test('should not create duplicate notifications for already active cycle', async () => {
            // Clear notifications
            await Notification.deleteMany({});

            // Mark cycle as ACTIVE
            const cycle = await Cycle.findById(cycleId);
            cycle.status = 'ACTIVE';
            await cycle.save();

            // Count notifications before
            const beforeCount = await Notification.countDocuments();

            // Try to open again (should fail)
            try {
                await CycleService.openCycle(cycleId);
            } catch (error) {
                // Expected to fail
            }

            // Count notifications after
            const afterCount = await Notification.countDocuments();

            // No new notifications should be created
            expect(afterCount).toBe(beforeCount);
        });
    });

    describe('✅ Manual Open - PUT /cycles/:id/open', () => {
        test('should allow admin to manually open cycle', async () => {
            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);
            expect(response.body.status).toBe('ACTIVE');
        });

        test('should change cycle status from UPCOMING to ACTIVE', async () => {
            await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            const updatedCycle = await Cycle.findById(cycleId);
            expect(updatedCycle.status).toBe('ACTIVE');
        });

        test('should update startDate to current time when manually opened', async () => {
            const beforeTime = new Date();

            await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            const afterTime = new Date();
            const updatedCycle = await Cycle.findById(cycleId);

            // Start date should be between before and after times
            expect(updatedCycle.startDate.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
            expect(updatedCycle.startDate.getTime()).toBeLessThanOrEqual(afterTime.getTime());
        });

        test('should send notifications when manually opened', async () => {
            await Notification.deleteMany({});

            await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            const notifications = await Notification.find({ type: 'CYCLE_START' });

            expect(notifications.length).toBeGreaterThan(0);
        });

        test('should log console message when manually opened', async () => {
            const consoleSpy = jest.spyOn(console, 'log');

            await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining('manually opened')
            );

            consoleSpy.mockRestore();
        });

        test('should return 404 for non-existent cycle', async () => {
            const fakeId = new mongoose.Types.ObjectId();

            const response = await request(app)
                .put(`/api/cycles/${fakeId}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(404);
            expect(response.body.error).toMatch(/not found/i);
        });

        test('should return 401 when opening cycle without authentication', async () => {
            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`);

            expect(response.status).toBe(401);
        });
    });

    describe('❌ Member Permission - Manual Open', () => {
        test('should return 403 when regular member tries to open cycle', async () => {
            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', regularMember._id);

            expect(response.status).toBe(403);
        });

        test('should return 403 when group member (non-admin) tries to open cycle', async () => {
            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', member2._id); // member2 is in group but not admin

            expect(response.status).toBe(403);
        });

        test('should only allow admin to manually open cycles', async () => {
            // Admin should succeed
            const adminResponse = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(adminResponse.status).toBe(200);

            // Create another UPCOMING cycle for member test
            const newCycle = await Cycle.create({
                groupId,
                cycleNumber: 50,
                startDate: new Date(Date.now() + 86400000),
                endDate: new Date(Date.now() + 172800000),
                status: 'UPCOMING',
                expectedPotAmount: 3000,
                payoutRecipient: member2._id
            });

            // Non-admin should fail
            const memberResponse = await request(app)
                .put(`/api/cycles/${newCycle._id}/open`)
                .set('x-user-id', member2._id);

            expect(memberResponse.status).toBe(403);
        });
    });

    describe('🔍 Additional Cycle Status Validation', () => {
        test('should not allow opening COMPLETED cycle', async () => {
            const cycle = await Cycle.findById(cycleId);
            cycle.status = 'COMPLETED';
            await cycle.save();

            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/not in UPCOMING state/i);
        });

        test('should not allow opening DISPUTED cycle', async () => {
            const cycle = await Cycle.findById(cycleId);
            cycle.status = 'DISPUTED';
            await cycle.save();

            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(400);
        });

        test('should only open cycles in UPCOMING status', async () => {
            // Verify initial status
            const cycle = await Cycle.findById(cycleId);
            expect(cycle.status).toBe('UPCOMING');

            // Open should succeed
            const response = await request(app)
                .put(`/api/cycles/${cycleId}/open`)
                .set('x-user-id', adminUser._id);

            expect(response.status).toBe(200);
        });
    });
});
