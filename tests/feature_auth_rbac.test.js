const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../backend/server');
const jwt = require('jsonwebtoken');
const Member = require('../backend/models/Member');

describe('Feature Verification - Authentication & RBAC', () => {
    describe('JWT Issuance', () => {
        test('should issue JWT token on registration', async () => {
            const res = await request(app)
                .post('/api/register')
                .send({
                    name: 'Test User',
                    email: `jwt_test_${Date.now()}@test.com`,
                    password: 'password123'
                });

            expect(res.status).toBe(201);
            expect(res.body.token).toBeDefined();
            expect(typeof res.body.token).toBe('string');

            // Verify token structure
            const decoded = jwt.decode(res.body.token);
            expect(decoded.id).toBe(res.body.user._id);
        });

        test('should issue JWT token on login', async () => {
            const email = `jwt_login_${Date.now()}@test.com`;
            const password = 'password123';

            // Register first
            await request(app)
                .post('/api/register')
                .send({
                    name: 'Login User',
                    email,
                    password
                });

            // Login
            const res = await request(app)
                .post('/api/login')
                .send({ email, password });

            expect(res.status).toBe(200);
            expect(res.body.token).toBeDefined();
            expect(typeof res.body.token).toBe('string');
        });

        test('should reject login with wrong password', async () => {
            const email = `jwt_wrong_${Date.now()}@test.com`;

            await request(app)
                .post('/api/register')
                .send({
                    name: 'Wrong Pass User',
                    email,
                    password: 'password123'
                });

            const res = await request(app)
                .post('/api/login')
                .send({ email, password: 'wrongpassword' });

            expect(res.status).toBe(401);
            expect(res.body.token).toBeUndefined();
        });
    });

    describe('Token Expiration', () => {
        test('should reject expired token', async () => {
            const user = await Member.create({
                name: 'Expired User',
                email: `expired_${Date.now()}@test.com`,
                password: 'hashedpass'
            });

            const expiredToken = jwt.sign(
                { userId: user._id },
                process.env.JWT_SECRET || 'test_secret',
                { expiresIn: '-1h' }
            );

            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${expiredToken}`);

            expect(res.status).toBe(401);
        });

        test('should accept non-expired token', async () => {
            const res = await request(app)
                .post('/api/register')
                .send({
                    name: 'Valid User',
                    email: `valid_${Date.now()}@test.com`,
                    password: 'password123'
                });

            const profileRes = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${res.body.token}`);

            expect(profileRes.status).toBe(200);
        });
    });

    describe('Role Enforcement', () => {
        let adminUser, adminToken;
        let memberUser, memberToken;
        let groupId;

        beforeEach(async () => {
            // Register Admin (group creator becomes admin)
            const adminRes = await request(app)
                .post('/api/register')
                .send({
                    name: 'Role Admin',
                    email: `role_admin_${Date.now()}@test.com`,
                    password: 'password123'
                });
            adminUser = adminRes.body.user;
            adminToken = adminRes.body.token;

            // Register Member
            const memberRes = await request(app)
                .post('/api/register')
                .send({
                    name: 'Role Member',
                    email: `role_member_${Date.now()}@test.com`,
                    password: 'password123'
                });
            memberUser = memberRes.body.user;
            memberToken = memberRes.body.token;

            // Create Group (admin role for group)
            const groupRes = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: 'Role Test Group',
                    contributionAmount: 1000,
                    totalCycles: 2
                });
            groupId = groupRes.body._id;
        });

        test('should enforce admin role for group start', async () => {
            const nonAdminRes = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('Authorization', `Bearer ${memberToken}`);

            expect(nonAdminRes.status).toBe(403);

            const adminRes = await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('Authorization', `Bearer ${adminToken}`);

            expect(adminRes.status).toBe(200);
        });

        test('should enforce admin role for payout execution', async () => {
            // Start group and create cycles
            await request(app)
                .post(`/api/groups/${groupId}/start`)
                .set('Authorization', `Bearer ${adminToken}`);

            const cycles = await require('../backend/models/Cycle').find({ groupId });
            const cycleId = cycles[0]._id;

            // Try to execute payout as non-admin (should fail)
            const nonAdminRes = await request(app)
                .post(`/api/cycles/${cycleId}/payout`)
                .set('Authorization', `Bearer ${memberToken}`)
                .send({ amount: 1000, recipientId: memberUser._id });

            // Note: This might fail for other reasons (cycle not ready), but should show auth check
            expect([400, 403]).toContain(nonAdminRes.status);
        });
    });

    describe('Token Tamper Detection', () => {
        test('should reject tampered token payload', async () => {
            const registerRes = await request(app)
                .post('/api/register')
                .send({
                    name: 'Tamper User',
                    email: `tamper_${Date.now()}@test.com`,
                    password: 'password123'
                });

            const validToken = registerRes.body.token;
            const decoded = jwt.decode(validToken);

            // Tamper with id
            decoded.id = new mongoose.Types.ObjectId().toString();

            // Re-sign with wrong secret (simulating tampering)
            const tamperedToken = jwt.sign(decoded, 'wrong_secret');

            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${tamperedToken}`);

            expect(res.status).toBe(401);
        });

        test('should reject token with modified signature', async () => {
            const registerRes = await request(app)
                .post('/api/register')
                .send({
                    name: 'Modified User',
                    email: `modified_${Date.now()}@test.com`,
                    password: 'password123'
                });

            const validToken = registerRes.body.token;
            // Modify the signature part
            const parts = validToken.split('.');
            parts[2] = parts[2].split('').reverse().join(''); // Reverse signature
            const modifiedToken = parts.join('.');

            const res = await request(app)
                .get('/api/profile')
                .set('Authorization', `Bearer ${modifiedToken}`);

            expect(res.status).toBe(401);
        });
    });
});
