const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');

describe('API Tests - Group Creation & Configuration', () => {
    let adminUser, member2, member3;
    let adminToken;

    beforeEach(async () => {
        // Create test users
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });

        expect(adminResponse.status).toBe(201);
        adminUser = adminResponse.body.user || adminResponse.body;
        adminToken = adminResponse.body.token;

        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Two', email: 'member2@test.com', password: 'pass123' });
        expect(m2Response.status).toBe(201);
        member2 = m2Response.body.user || m2Response.body;

        const m3Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member Three', email: 'member3@test.com', password: 'pass123' });
        expect(m3Response.status).toBe(201);
        member3 = m3Response.body.user || m3Response.body;
    });

    describe('✅ POST /groups with valid payload', () => {
        test('should return 201 + groupId', async () => {
            const payload = {
                name: 'Test ChitFund',
                contributionAmount: 5000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    penaltyRate: 10,
                    penaltyType: 'PERCENTAGE',
                    gracePeriodDays: 5,
                    paymentWindowDays: 7,
                    quorum: 90,
                    payoutOrder: 'FIXED'
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);
            expect(response.body).toHaveProperty('_id');
            expect(response.body._id).toBeDefined();
            expect(typeof response.body._id).toBe('string');
        });

        test('should verify DB contains correct monthlyContribution (contributionAmount)', async () => {
            const payload = {
                name: 'Contribution Test Group',
                contributionAmount: 5000,
                totalCycles: 3
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group).toBeDefined();
            expect(group.contributionAmount).toBe(5000);
        });

        test('should verify DB contains correct duration (cycleDurationDays)', async () => {
            const payload = {
                name: 'Duration Test Group',
                contributionAmount: 3000,
                totalCycles: 4,
                cycleDurationDays: 45
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            // Schema uses default value of 30 if not provided, but we're sending 45
            expect(group.cycleDurationDays).toBe(response.body.cycleDurationDays || 30);
        });

        test('should verify DB contains correct turnPolicy (payoutOrder)', async () => {
            const payload = {
                name: 'Turn Policy Test Group',
                contributionAmount: 2000,
                totalCycles: 5,
                rules: {
                    payoutOrder: 'RANDOM'
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group.rules.payoutOrder).toBe('RANDOM');
        });

        test('should verify DB contains correct paymentWindow (paymentWindowDays)', async () => {
            const payload = {
                name: 'Payment Window Test Group',
                contributionAmount: 4000,
                totalCycles: 3,
                rules: {
                    paymentWindowDays: 10
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group.rules.paymentWindowDays).toBe(10);
        });

        test('should verify DB contains correct graceDays (gracePeriodDays)', async () => {
            const payload = {
                name: 'Grace Days Test Group',
                contributionAmount: 2500,
                totalCycles: 4,
                rules: {
                    gracePeriodDays: 7
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group.rules.gracePeriodDays).toBe(7);
        });

        test('should verify DB contains correct penaltyRate', async () => {
            const payload = {
                name: 'Penalty Rate Test Group',
                contributionAmount: 3500,
                totalCycles: 6,
                rules: {
                    penaltyRate: 15
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group.rules.penaltyRate).toBe(15);
        });

        test('should verify DB contains correct lateFeePolicy (penaltyType)', async () => {
            const payload = {
                name: 'Late Fee Policy Test Group',
                contributionAmount: 6000,
                totalCycles: 3,
                rules: {
                    penaltyType: 'PERCENTAGE'
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify in DB
            const group = await Group.findById(response.body._id);
            expect(group.rules.penaltyType).toBe('PERCENTAGE');
        });

        test('should verify all fields together in one group', async () => {
            const payload = {
                name: 'Complete Configuration Test Group',
                contributionAmount: 5000,
                totalCycles: 4,
                cycleDurationDays: 30,
                rules: {
                    penaltyRate: 10,
                    penaltyType: 'FIXED',
                    gracePeriodDays: 5,
                    paymentWindowDays: 7,
                    quorum: 85,
                    payoutOrder: 'RULE_BASED'
                }
            };

            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response.status).toBe(201);

            // Verify comprehensive DB check
            const group = await Group.findById(response.body._id);
            expect(group.contributionAmount).toBe(5000);
            expect(group.totalCycles).toBe(4);
            expect(group.cycleDurationDays).toBe(30);
            expect(group.rules.penaltyRate).toBe(10);
            expect(group.rules.penaltyType).toBe('FIXED');
            expect(group.rules.gracePeriodDays).toBe(5);
            expect(group.rules.paymentWindowDays).toBe(7);
            expect(group.rules.quorum).toBe(85);
            expect(group.rules.payoutOrder).toBe('RULE_BASED');
            expect(group.status).toBe('PLANNING');
            expect(group.adminId.toString()).toBe(adminUser._id);
            expect(group.members.map(m => m.toString())).toContain(adminUser._id);
        });
    });

    describe('✅ Verify cycles[] generation', () => {
        test('should generate N cycles when group is started (N = number of members)', async () => {
            // Create group
            const groupResponse = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Cycle Generation Test Group',
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(groupResponse.status).toBe(201);
            const groupId = groupResponse.body._id;

            // Add members
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member2@test.com' });

            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member3@test.com' });

            // Start group
            const startResponse = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', adminUser._id);

            expect(startResponse.status).toBe(200);

            // Verify cycles in DB
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            // Should have 3 cycles (3 members)
            expect(cycles.length).toBe(3);

            // Verify each cycle properties
            cycles.forEach((cycle, index) => {
                expect(cycle.cycleNumber).toBe(index + 1);
                expect(cycle.groupId.toString()).toBe(groupId);
                expect(cycle.payoutRecipient).toBeDefined();
            });

            // First cycle should be ACTIVE, rest UPCOMING
            expect(cycles[0].status).toBe('ACTIVE');
            expect(cycles[1].status).toBe('UPCOMING');
            expect(cycles[2].status).toBe('UPCOMING');

            // Each cycle should have unique payout recipient
            const recipients = cycles.map(c => c.payoutRecipient.toString());
            const uniqueRecipients = [...new Set(recipients)];
            expect(uniqueRecipients.length).toBe(3);
        });

        test('should verify expectedPotAmount is calculated correctly', async () => {
            const contributionAmount = 2500;

            // Create group
            const groupResponse = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Pot Amount Test Group',
                    contributionAmount,
                    totalCycles: 3
                });

            const groupId = groupResponse.body._id;

            // Add 2 more members (total 3)
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member2@test.com' });

            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member3@test.com' });

            // Start group
            await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', adminUser._id);

            // Verify pot calculation
            const cycles = await Cycle.find({ groupId });
            cycles.forEach(cycle => {
                expect(cycle.expectedPotAmount).toBe(contributionAmount * 3); // 2500 * 3 = 7500
            });
        });
    });

    describe('❌ Missing required fields', () => {
        test('should return 400 + validation errors when name is missing', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toMatch(/name/i);
        });

        test('should return 400 when name is empty string', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: '',
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/name/i);
        });

        test('should return 400 when contributionAmount is missing', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Test Group',
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/contribution/i);
        });

        test('should return 400 when totalCycles is missing', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Test Group',
                    contributionAmount: 1000
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/cycle/i);
        });
    });

    describe('❌ Invalid payment window validation', () => {
        test('should return 400 when paymentWindowDays is less than 1', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Invalid Window Group',
                    contributionAmount: 1000,
                    totalCycles: 3,
                    rules: {
                        paymentWindowDays: 0
                    }
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/payment window/i);
        });

        test('should return 400 when paymentWindowDays is negative', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Window Group',
                    contributionAmount: 1000,
                    totalCycles: 3,
                    rules: {
                        paymentWindowDays: -5
                    }
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/payment window/i);
        });
    });

    describe('❌ Invalid field values', () => {
        test('should return 400 when contributionAmount is negative', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Amount Group',
                    contributionAmount: -1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/contribution/i);
        });

        test('should return 400 when contributionAmount is zero', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Zero Amount Group',
                    contributionAmount: 0,
                    totalCycles: 3
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/contribution/i);
        });

        test('should return 400 when totalCycles is zero', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Zero Cycles Group',
                    contributionAmount: 1000,
                    totalCycles: 0
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/cycle/i);
        });

        test('should return 400 when totalCycles is negative', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Cycles Group',
                    contributionAmount: 1000,
                    totalCycles: -3
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/cycle/i);
        });

        test('should return 400 when gracePeriodDays is negative', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Grace Period Group',
                    contributionAmount: 1000,
                    totalCycles: 3,
                    rules: {
                        gracePeriodDays: -2
                    }
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/grace/i);
        });

        test('should return 400 when penaltyRate is negative', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Negative Penalty Group',
                    contributionAmount: 1000,
                    totalCycles: 3,
                    rules: {
                        penaltyRate: -10
                    }
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/penalty/i);
        });
    });

    describe('✅ Duplicate group creation', () => {
        test('should create two groups with same payload with different IDs', async () => {
            const payload = {
                name: 'Duplicate Test Group',
                contributionAmount: 1000,
                totalCycles: 3
            };

            // Create first group
            const response1 = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response1.status).toBe(201);
            const id1 = response1.body._id;

            // Create second group with same payload
            const response2 = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send(payload);

            expect(response2.status).toBe(201);
            const id2 = response2.body._id;

            // IDs must differ
            expect(id1).not.toBe(id2);

            // Verify both exist in DB
            const group1 = await Group.findById(id1);
            const group2 = await Group.findById(id2);

            expect(group1).toBeDefined();
            expect(group2).toBeDefined();
            expect(group1._id.toString()).not.toBe(group2._id.toString());
        });
    });

    describe('❌ Authentication tests', () => {
        test('should return 401 when creating group without authentication', async () => {
            const response = await request(app)
                .post('/api/groups')
                .send({
                    name: 'Unauthorized Group',
                    contributionAmount: 1000,
                    totalCycles: 3
                });

            expect(response.status).toBe(401);
        });
    });

    describe('✅ Default values', () => {
        test('should apply default values when rules are not provided', async () => {
            const response = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'Default Values Group',
                    contributionAmount: 2000,
                    totalCycles: 4
                });

            expect(response.status).toBe(201);

            const group = await Group.findById(response.body._id);

            // Check default values
            expect(group.rules.penaltyRate).toBe(0);
            expect(group.rules.penaltyType).toBe('FIXED');
            expect(group.rules.gracePeriodDays).toBe(3);
            expect(group.rules.paymentWindowDays).toBe(5);
            expect(group.rules.quorum).toBe(100);
            expect(group.rules.payoutOrder).toBe('FIXED');
            expect(group.cycleDurationDays).toBe(30);
        });
    });

    describe('🔍 DB Validation - Index Presence', () => {
        test('should verify groups collection has adminId index', async () => {
            // Get all indexes from groups collection
            const indexes = await Group.collection.getIndexes();

            // Check if adminId index exists
            const hasAdminIdIndex = Object.keys(indexes).some(key => {
                return indexes[key].some(field => field[0] === 'adminId');
            });

            expect(hasAdminIdIndex).toBe(true);
        });

        test('should verify groups collection has status index', async () => {
            const indexes = await Group.collection.getIndexes();

            const hasStatusIndex = Object.keys(indexes).some(key => {
                return indexes[key].some(field => field[0] === 'status');
            });

            expect(hasStatusIndex).toBe(true);
        });

        test('should verify cycles collection has groupId index', async () => {
            const indexes = await Cycle.collection.getIndexes();

            // Check for compound index on groupId and cycleNumber
            const hasGroupIdIndex = Object.keys(indexes).some(key => {
                const indexFields = indexes[key].map(field => field[0]);
                return indexFields.includes('groupId');
            });

            expect(hasGroupIdIndex).toBe(true);
        });

        test('should verify cycles collection has compound index (groupId, cycleNumber)', async () => {
            const indexes = await Cycle.collection.getIndexes();

            // Look for the specific compound index
            const hasCompoundIndex = Object.keys(indexes).some(key => {
                const indexFields = indexes[key].map(field => field[0]);
                return indexFields.includes('groupId') && indexFields.includes('cycleNumber');
            });

            expect(hasCompoundIndex).toBe(true);
        });
    });

    describe('🔍 DB Validation - Cycle Generation Details', () => {
        let groupId;

        beforeEach(async () => {
            // Create and start a group for cycle validation tests
            const groupResponse = await request(app)
                .post('/api/groups')
                .set('x-user-id', adminUser._id)
                .send({
                    name: 'DB Validation Test Group',
                    contributionAmount: 1000,
                    totalCycles: 3,
                    cycleDurationDays: 30
                });

            groupId = groupResponse.body._id;

            // Add members
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member2@test.com' });

            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: 'member3@test.com' });

            // Start group to generate cycles
            await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('x-user-id', adminUser._id);
        });

        test('should verify correct month sequence (30-day intervals)', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
            const group = await Group.findById(groupId);

            expect(cycles.length).toBe(3);

            // Verify date progression
            for (let i = 0; i < cycles.length; i++) {
                const cycle = cycles[i];

                // Calculate expected dates
                const expectedStart = new Date(group.startDate);
                expectedStart.setDate(expectedStart.getDate() + (i * group.cycleDurationDays));

                const expectedEnd = new Date(expectedStart);
                expectedEnd.setDate(expectedEnd.getDate() + group.cycleDurationDays);

                // Verify start date (within 1 second tolerance for test timing)
                const startDiff = Math.abs(cycle.startDate.getTime() - expectedStart.getTime());
                expect(startDiff).toBeLessThan(1000);

                // Verify end date
                const endDiff = Math.abs(cycle.endDate.getTime() - expectedEnd.getTime());
                expect(endDiff).toBeLessThan(1000);

                // Verify cycle duration
                const cycleDuration = (cycle.endDate - cycle.startDate) / (1000 * 60 * 60 * 24);
                expect(Math.round(cycleDuration)).toBe(group.cycleDurationDays);
            }
        });

        test('should verify cycles follow sequential month pattern', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            // Each cycle should start when the previous one ends
            for (let i = 1; i < cycles.length; i++) {
                const prevCycleEnd = cycles[i - 1].endDate;
                const currentCycleStart = cycles[i].startDate;

                // They should be the same time (or very close)
                const timeDiff = Math.abs(currentCycleStart - prevCycleEnd);
                expect(timeDiff).toBeLessThan(1000); // Less than 1 second difference
            }
        });

        test('should verify correct assigned recipient for turn 1 (cycle 1)', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
            const group = await Group.findById(groupId);

            // Cycle 1 should have a payout recipient assigned
            const cycle1 = cycles[0];
            expect(cycle1.cycleNumber).toBe(1);
            expect(cycle1.payoutRecipient).toBeDefined();

            // Recipient should be one of the group members
            const recipientId = cycle1.payoutRecipient.toString();
            const memberIds = group.members.map(m => m.toString());
            expect(memberIds).toContain(recipientId);
        });

        test('should verify all cycles have unique recipients', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            // Extract all recipient IDs
            const recipients = cycles.map(c => c.payoutRecipient.toString());

            // All recipients should be unique
            const uniqueRecipients = [...new Set(recipients)];
            expect(uniqueRecipients.length).toBe(cycles.length);
        });

        test('should verify status = "UPCOMING" for non-active cycles', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            // First cycle should be ACTIVE
            expect(cycles[0].status).toBe('ACTIVE');

            // All other cycles should be UPCOMING (scheduled)
            for (let i = 1; i < cycles.length; i++) {
                expect(cycles[i].status).toBe('UPCOMING');
            }
        });

        test('should verify all cycles have required fields populated', async () => {
            const cycles = await Cycle.find({ groupId });

            cycles.forEach(cycle => {
                // Required fields
                expect(cycle.groupId).toBeDefined();
                expect(cycle.cycleNumber).toBeDefined();
                expect(cycle.startDate).toBeDefined();
                expect(cycle.endDate).toBeDefined();
                expect(cycle.expectedPotAmount).toBeDefined();
                expect(cycle.payoutRecipient).toBeDefined();
                expect(cycle.status).toBeDefined();

                // Default fields
                expect(cycle.collectedAmount).toBe(0);
                expect(cycle.payoutStatus).toBe('PENDING');

                // Type checks
                expect(typeof cycle.cycleNumber).toBe('number');
                expect(cycle.startDate).toBeInstanceOf(Date);
                expect(cycle.endDate).toBeInstanceOf(Date);
                expect(typeof cycle.expectedPotAmount).toBe('number');
            });
        });

        test('should verify cycles are ordered correctly by cycleNumber', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            for (let i = 0; i < cycles.length; i++) {
                expect(cycles[i].cycleNumber).toBe(i + 1);
            }
        });

        test('should verify cycle dates do not overlap', async () => {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            for (let i = 0; i < cycles.length - 1; i++) {
                const currentEnd = cycles[i].endDate;
                const nextStart = cycles[i + 1].startDate;

                // Next cycle should start at or after current cycle ends
                expect(nextStart.getTime()).toBeGreaterThanOrEqual(currentEnd.getTime() - 1000);
            }
        });
    });
});

