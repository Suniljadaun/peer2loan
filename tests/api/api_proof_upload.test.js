const request = require('supertest');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const app = require('../../backend/server');
const Group = require('../../backend/models/Group');
const Member = require('../../backend/models/Member');
const Cycle = require('../../backend/models/Cycle');

describe('API Tests - Proof Upload Validation', () => {
    let adminUser, member1;
    let groupId, cycleId;
    const testFilesDir = path.join(__dirname, 'test_files');

    beforeAll(() => {
        // Create dummy test files
        if (!fs.existsSync(testFilesDir)) {
            fs.mkdirSync(testFilesDir);
        }
        fs.writeFileSync(path.join(testFilesDir, 'test.jpg'), 'dummy image content');
        fs.writeFileSync(path.join(testFilesDir, 'test.png'), 'dummy png content');
        fs.writeFileSync(path.join(testFilesDir, 'test.exe'), 'dummy exe content');
        fs.writeFileSync(path.join(testFilesDir, 'test.txt'), 'dummy text content');

        // Create large file > 5MB
        const largeBuffer = Buffer.alloc(6 * 1024 * 1024); // 6MB
        fs.writeFileSync(path.join(testFilesDir, 'large.jpg'), largeBuffer);
    });

    afterAll(() => {
        // Cleanup test files
        if (fs.existsSync(testFilesDir)) {
            fs.rmSync(testFilesDir, { recursive: true, force: true });
        }
    });

    beforeEach(async () => {
        // Setup users and group
        const adminResponse = await request(app)
            .post('/api/register')
            .send({ name: 'Admin User', email: 'admin@test.com', password: 'pass123' });
        adminUser = adminResponse.body.user || adminResponse.body;

        const m1Response = await request(app)
            .post('/api/register')
            .send({ name: 'Member One', email: 'member1@test.com', password: 'pass123' });
        member1 = m1Response.body.user || m1Response.body;

        const groupResponse = await request(app)
            .post('/api/groups')
            .set('x-user-id', adminUser._id)
            .send({
                name: 'Upload Test Group',
                contributionAmount: 1000,
                totalCycles: 3,
                cycleDurationDays: 30,
                rules: {
                    paymentWindowDays: 30 // Open window immediately
                }
            });
        groupId = groupResponse.body._id;

        await request(app)
            .post(`/api/groups/${groupId}/members`)
            .set('x-user-id', adminUser._id)
            .send({ email: member1.email });

        await request(app)
            .post(`/api/groups/${groupId}/start`)
            .set('x-user-id', adminUser._id);

        const cycles = await Cycle.find({ groupId, status: 'ACTIVE' });
        if (cycles.length > 0) {
            cycleId = cycles[0]._id;
        } else {
            const upcoming = await Cycle.findOne({ groupId, status: 'UPCOMING' });
            if (upcoming) {
                cycleId = upcoming._id;
                await request(app)
                    .put(`/api/cycles/${cycleId}/open`)
                    .set('x-user-id', adminUser._id);
            }
        }
    });

    describe('✅ Valid Uploads', () => {
        test('should upload JPG successfully', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_JPG')
                .attach('proofFile', path.join(testFilesDir, 'test.jpg'));

            expect(response.status).toBe(201);
            expect(response.body.payment).toBeDefined();
            expect(response.body.payment.proofUrl).toMatch(/uploads\/proofs\/.*test\.jpg/);
        });

        test('should upload PNG successfully', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_PNG')
                .attach('proofFile', path.join(testFilesDir, 'test.png'));

            expect(response.status).toBe(201);
        });
    });

    describe('❌ Invalid File Types', () => {
        test('should reject EXE file with 415 Unsupported Media Type', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_EXE')
                .attach('proofFile', path.join(testFilesDir, 'test.exe'));

            expect(response.status).toBe(415);
            expect(response.body.error).toMatch(/only jpg and png/i);
        });

        test('should reject text file with 415', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_TXT')
                .attach('proofFile', path.join(testFilesDir, 'test.txt'));

            expect(response.status).toBe(415);
        });
    });

    describe('❌ File Size Limit', () => {
        test('should reject file larger than 5MB with 413 Payload Too Large', async () => {
            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_LARGE')
                .attach('proofFile', path.join(testFilesDir, 'large.jpg'));

            expect(response.status).toBe(413);
            expect(response.body.error).toMatch(/too large/i);
        });
    });

    describe('🛡️ Security Sanitization', () => {
        test('should sanitize filename with SQL injection payload', async () => {
            // Create a file with malicious name
            const maliciousName = "test'; DROP TABLE users; --.jpg";
            const maliciousPath = path.join(testFilesDir, maliciousName);
            fs.writeFileSync(maliciousPath, 'dummy content');

            const response = await request(app)
                .post(`/api/cycles/${cycleId}/pay`)
                .set('x-user-id', member1._id)
                .field('amount', 1000)
                .field('transactionReference', 'TXN_SQLI')
                .attach('proofFile', maliciousPath);

            expect(response.status).toBe(201);

            // Check saved filename in DB/Response
            // The middleware should have replaced special chars
            const savedPath = response.body.payment.proofUrl;
            expect(savedPath).not.toContain('DROP TABLE');
            expect(savedPath).not.toContain(';');
            expect(savedPath).toMatch(/test___DROP_TABLE_users__--\.jpg/); // Underscores replace special chars, dashes preserved

            // Cleanup
            fs.unlinkSync(maliciousPath);
        });
    });
});
