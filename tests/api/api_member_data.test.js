const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../backend/server');
const Member = require('../../backend/models/Member');
const Group = require('../../backend/models/Group');

describe('API Tests - Member Data Validation', () => {
    let member1, member2, adminUser;
    let groupId;

    beforeEach(async () => {
        // Create test members
        const m1Response = await request(app)
            .post('/api/register')
            .send({ name: 'Test Member 1', email: 'member1@test.com', password: 'pass123' });

        member1 = m1Response.body.user || m1Response.body;

        const m2Response = await request(app)
            .post('/api/register')
            .send({ name: 'Test Member 2', email: 'member2@test.com', password: 'pass123' });

        member2 = m2Response.body.user || m2Response.body;

        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });

        adminUser = adminResponse.body.user || adminResponse.body;

        // Create a test group
        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Member Data Test Group',
                contributionAmount: 1000,
                totalCycles: 3
            });

        groupId = groupResponse.body._id;
    });

    describe('✅ Member Document Structure', () => {
        test('should contain required fields after registration', async () => {
            const member = await Member.findById(member1._id);

            // Required fields
            expect(member).toHaveProperty('name');
            expect(member).toHaveProperty('email');
            expect(member).toHaveProperty('role');
            expect(member).toHaveProperty('status');
            expect(member).toHaveProperty('groups');
            expect(member).toHaveProperty('createdAt');
            expect(member).toHaveProperty('updatedAt');

            // Optional fields that should exist but may be null/undefined
            expect(member).toHaveProperty('phone');
            expect(member).toHaveProperty('bankDetails');
            expect(member).toHaveProperty('netPosition');
        });

        test('should have default values for certain fields', async () => {
            const member = await Member.findById(member1._id);

            expect(member.role).toBe('MEMBER');
            expect(member.status).toBe('ACTIVE');
            expect(member.netPosition).toBe(0);
            expect(Array.isArray(member.groups)).toBe(true);
            expect(member.groups.length).toBe(0); // No groups yet
        });

        test('should have email index for fast lookups', async () => {
            const indexes = await Member.collection.getIndexes();

            const hasEmailIndex = Object.keys(indexes).some(key => {
                return indexes[key].some(field => field[0] === 'email');
            });

            expect(hasEmailIndex).toBe(true);
        });
    });

    describe('📧 Email Field Validation', () => {
        test('should contain valid email in lowercase', async () => {
            const member = await Member.findById(member1._id);

            expect(member.email).toBe('member1@test.com');
            expect(member.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
        });

        test('should convert email to lowercase on save', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    name: 'Uppercase Email User',
                    email: 'UPPERCASE@TEST.COM',
                    password: 'pass123'
                });

            expect(response.status).toBe(201);

            const member = await Member.findById(response.body.user._id);
            expect(member.email).toBe('uppercase@test.com');
        });

        test('should reject duplicate email addresses', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    name: 'Duplicate User',
                    email: 'member1@test.com', // Already exists
                    password: 'pass123'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/already registered/i);
        });

        test('should reject invalid email format', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    name: 'Invalid Email User',
                    email: 'not-an-email',
                    password: 'pass123'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/invalid email/i);
        });

        test('should reject email with leading/trailing whitespace (validates before trim)', async () => {
            // Current implementation validates email BEFORE trimming
            // So emails with spaces will be rejected
            const response = await request(app)
                .post('/api/register')
                .send({
                    name: 'Whitespace Email User',
                    email: '  spaced@test.com  ',
                    password: 'pass123'
                });

            // Expected to fail validation since regex runs before trim
            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/invalid email/i);
        });
    });

    describe('📞 Phone Field Validation', () => {
        test('should allow phone field to be optional', async () => {
            const member = await Member.findById(member1._id);

            // Phone is optional, so it might be undefined
            expect(member.phone === undefined || member.phone === null || typeof member.phone === 'string').toBe(true);
        });

        test('should store phone number if provided in DB', async () => {
            // Update member with phone
            const member = await Member.findById(member1._id);
            member.phone = '+1234567890';
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.phone).toBe('+1234567890');
        });

        test('should trim whitespace from phone number', async () => {
            const member = await Member.findById(member1._id);
            member.phone = '  +9876543210  ';
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.phone).toBe('+9876543210');
        });
    });

    describe('🏦 UPI/Bank Info Fields', () => {
        test('should have bankDetails object structure', async () => {
            const member = await Member.findById(member1._id);

            expect(member.bankDetails).toBeDefined();
            expect(typeof member.bankDetails).toBe('object');
        });

        test('should store account number in bankDetails', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                accountNumber: '1234567890',
                ifsc: 'HDFC0001234',
                upiId: 'test@upi'
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.bankDetails.accountNumber).toBe('1234567890');
        });

        test('should store IFSC code in bankDetails', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                accountNumber: '9876543210',
                ifsc: 'ICIC0004321',
                upiId: 'member@paytm'
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.bankDetails.ifsc).toBe('ICIC0004321');
        });

        test('should store UPI ID in bankDetails', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                upiId: 'testuser@okaxis'
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.bankDetails.upiId).toBe('testuser@okaxis');
        });

        test('should allow partial bankDetails (only UPI)', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                upiId: 'onlyupi@paytm'
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.bankDetails.upiId).toBe('onlyupi@paytm');
            expect(updatedMember.bankDetails.accountNumber).toBeUndefined();
            expect(updatedMember.bankDetails.ifsc).toBeUndefined();
        });

        test('should allow partial bankDetails (only bank account)', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                accountNumber: '5555666677',
                ifsc: 'SBIN0001111'
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.bankDetails.accountNumber).toBe('5555666677');
            expect(updatedMember.bankDetails.ifsc).toBe('SBIN0001111');
            expect(updatedMember.bankDetails.upiId).toBeUndefined();
        });
    });

    describe('❌ Missing Payout Account Validation', () => {
        test('should identify member without any bankDetails', async () => {
            const member = await Member.findById(member1._id);

            const hasPayoutAccount =
                (member.bankDetails?.accountNumber && member.bankDetails?.ifsc) ||
                member.bankDetails?.upiId;

            expect(hasPayoutAccount).toBeFalsy();
        });

        test('should identify member with incomplete bank details (missing IFSC)', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                accountNumber: '1234567890'
                // Missing IFSC
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            const hasCompleteBankDetails =
                updatedMember.bankDetails?.accountNumber &&
                updatedMember.bankDetails?.ifsc;

            expect(hasCompleteBankDetails).toBeFalsy();
        });

        test('should identify member with incomplete bank details (missing account number)', async () => {
            const member = await Member.findById(member1._id);
            member.bankDetails = {
                ifsc: 'HDFC0001234'
                // Missing account number
            };
            await member.save();

            const updatedMember = await Member.findById(member1._id);
            const hasCompleteBankDetails =
                updatedMember.bankDetails?.accountNumber &&
                updatedMember.bankDetails?.ifsc;

            expect(hasCompleteBankDetails).toBeFalsy();
        });

        test('should validate member has either complete bank details OR UPI', async () => {
            const member = await Member.findById(member1._id);

            // No payout details initially
            let hasValidPayout =
                (member.bankDetails?.accountNumber && member.bankDetails?.ifsc) ||
                member.bankDetails?.upiId;
            expect(hasValidPayout).toBeFalsy();

            // Add UPI - should be valid
            member.bankDetails = { upiId: 'test@upi' };
            await member.save();

            let updated = await Member.findById(member1._id);
            hasValidPayout =
                (updated.bankDetails?.accountNumber && updated.bankDetails?.ifsc) ||
                updated.bankDetails?.upiId;
            expect(hasValidPayout).toBeTruthy();

            // Add complete bank details - should be valid
            member.bankDetails = {
                accountNumber: '1234567890',
                ifsc: 'HDFC0001234'
            };
            await member.save();

            updated = await Member.findById(member1._id);
            hasValidPayout =
                (updated.bankDetails?.accountNumber && updated.bankDetails?.ifsc) ||
                updated.bankDetails?.upiId;
            expect(hasValidPayout).toBeTruthy();
        });
    });

    describe('🔍 Additional Member Fields', () => {
        test('should track member groups array', async () => {
            // Add member to group
            await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('x-user-id', adminUser._id)
                .send({ email: member1.email });

            const updatedMember = await Member.findById(member1._id);
            expect(updatedMember.groups.length).toBe(1);
            expect(updatedMember.groups[0].toString()).toBe(groupId);
        });

        test('should maintain netPosition field', async () => {
            const member = await Member.findById(member1._id);

            expect(member.netPosition).toBeDefined();
            expect(typeof member.netPosition).toBe('number');
            expect(member.netPosition).toBe(0); // Default
        });

        test('should have payoutsReceived array', async () => {
            const member = await Member.findById(member1._id);

            expect(member.payoutsReceived).toBeDefined();
            expect(Array.isArray(member.payoutsReceived)).toBe(true);
        });

        test('should track member status', async () => {
            const member = await Member.findById(member1._id);

            expect(member.status).toBeDefined();
            expect(['INVITED', 'CONFIRMED', 'ACTIVE', 'INACTIVE', 'SUSPENDED']).toContain(member.status);
        });

        test('should track member role', async () => {
            const member = await Member.findById(member1._id);

            expect(member.role).toBeDefined();
            expect(['ADMIN', 'MEMBER', 'AUDITOR']).toContain(member.role);
            expect(member.role).toBe('MEMBER'); // Default
        });
    });

    describe('⚠️ Missing Fields (Not Yet Implemented)', () => {
        test('NOTE: emergencyContact field is not currently in schema', async () => {
            const member = await Member.findById(member1._id);

            // This field doesn't exist yet
            expect(member.emergencyContact).toBeUndefined();
        });

        test('NOTE: KYC fields are not currently in schema', async () => {
            const member = await Member.findById(member1._id);

            // These fields don't exist yet
            expect(member.kycDetails).toBeUndefined();
            expect(member.kycStatus).toBeUndefined();
            expect(member.kycDocuments).toBeUndefined();
        });
    });

    describe('🔐 Password Security', () => {
        test('should not include password in JSON response', async () => {
            const member = await Member.findById(member1._id);
            const json = member.toJSON();

            expect(json.password).toBeUndefined();
        });

        test('should hash password before saving', async () => {
            const member = await Member.findById(member1._id).select('+password');

            // Password should be hashed (not equal to 'pass123')
            expect(member.password).toBeDefined();
            expect(member.password).not.toBe('pass123');
            expect(member.password.length).toBeGreaterThan(20); // Hashed passwords are longer
        });

        test('should be able to compare password', async () => {
            const member = await Member.findById(member1._id).select('+password');

            const isMatch = await member.comparePassword('pass123');
            expect(isMatch).toBe(true);

            const isNotMatch = await member.comparePassword('wrongpassword');
            expect(isNotMatch).toBe(false);
        });
    });
});
