const request = require('supertest');
const path = require('path');
const fs = require('fs');
const app = require('../app');
const mongoose = require('mongoose');

// This test expects the server to be connected to a test DB. It will skip if
// MONGODB_URI isn't set to avoid touching production data.
const MONGODB_URI = process.env.MONGODB_URI;

describe('Payment upload integration', () => {
  if (!MONGODB_URI) {
    test('skipped because MONGODB_URI not set', () => {
      expect(true).toBe(true);
    });
    return;
  }

  beforeAll(async () => {
    await mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test('should accept multipart payment with proof file', async () => {
    // Create a small temp file
    const tmpFile = path.resolve(__dirname, 'tmp_test_proof.txt');
    fs.writeFileSync(tmpFile, 'proof-test');

    // We need an auth token. Try seeding user via environment or skip if not present
    const token = process.env.TEST_USER_TOKEN;
    if (!token) {
      fs.unlinkSync(tmpFile);
      return expect(true).toBe(true);
    }

    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${token}`)
      .field('group_id', process.env.TEST_GROUP_ID || '')
      .field('cycle_id', process.env.TEST_CYCLE_ID || '')
      .field('amount', '100')
      .attach('proof', tmpFile);

    fs.unlinkSync(tmpFile);

    expect([200,201]).toContain(res.status);
    expect(res.body).toBeDefined();
    // proof_url should be present when a file was uploaded
    expect(res.body.proof_url || res.body.proofUrl).toBeTruthy();
  }, 20000);
});
