const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const apiRoutes = require('./routes/api');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database Connection
const dbUri = process.env.MONGODB_URI ||
    (process.env.NODE_ENV === 'test'
        ? 'mongodb://localhost:27017/peer2loan-test'
        : 'mongodb://localhost:27017/peer2loan');

mongoose.connect(dbUri)
    .then(() => {
        console.log(`MongoDB Connected to ${dbUri}`);

        // Start automated penalty checker (only in non-test mode)
        if (process.env.NODE_ENV !== 'test') {
            const { startPenaltyScheduler } = require('./jobs/penaltyScheduler');
            startPenaltyScheduler();
        }
    })
    .catch(err => console.error('MongoDB Connection Error:', err));

// Routes
app.use('/api', apiRoutes);

// Error Handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!', message: err.message });
});

// Start server only if not in test mode
if (process.env.NODE_ENV !== 'test') {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

// Export app for testing
module.exports = app;
