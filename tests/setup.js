const mongoose = require('mongoose');

// Use actual MongoDB connection for tests
beforeAll(async () => {
    // MongoDB connection is handled by server.js
    // Just ensure we're connected
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/peer2loan-test', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
    }
}, 30000);

afterAll(async () => {
    // Clean up but don't disconnect as other tests might be running
    await mongoose.connection.close();
});

beforeEach(async () => {
    // Skip cleanup for E2E flow test which relies on state persistence
    // Skip cleanup for e2e_flow tests to persist state
    if (expect.getState().testPath.includes('e2e_flow')) {
        return;
    }
    console.log('SETUP: Cleaning up database');
    const collections = mongoose.connection.collections;
    for (const key in collections) {
        await collections[key].deleteMany({});
    }
});
