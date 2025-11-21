// server/app.js
const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') }); // Load .env from root

const app = express();

// Connect to MongoDB (don't auto-connect when running tests — tests may manage connections)
if (process.env.NODE_ENV !== 'test') {
	connectDB();
}

// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: true })); // For parsing application/x-www-form-urlencoded
app.use(morgan('dev')); // Logger

// In production we serve uploads via an authenticated route mounted at /api/uploads
// Keep a development-only convenience static serve for local testing
const uploadsPath = path.resolve(__dirname, 'uploads');
if (process.env.NODE_ENV === 'development') {
	app.use('/uploads', express.static(uploadsPath));
}

// Routes
// Wrap requires to log the typeof each module before mounting. This helps detect
// modules that don't export a router (which causes app.use() errors).
console.log('loading routes...');
const _r = (p) => { const m = require(p); console.log('route', p, 'exportType=', typeof m); return m; };
const mounts = [
	['/api/auth', './routes/authRoutes'],
	['/api/users', './routes/userRoutes'],
	['/api/groups', './routes/groupRoutes'],
	['/api/cycles', './routes/cycleRoutes'],
	['/api/payments', './routes/paymentRoutes'],
	['/api/uploads', './routes/downloadRoutes'],
	['/api/members', './routes/memberRoutes'],
	['/api/notifications', './routes/notificationRoutes'],
	['/api/reports', './routes/reportRoutes'],
	['/api/payouts', './routes/payoutRoutes'],
	['/health', './routes/healthRoutes'],
];

for (const [routePath, modPath] of mounts) {
	try {
		const mod = _r(modPath);
		app.use(routePath, mod);
		console.log('mounted', routePath, '->', modPath);
	} catch (err) {
		console.error('Failed to mount', routePath, 'from', modPath);
		console.error('module value:', (() => { try { return require(modPath); } catch (e) { return String(e); } })());
		console.error(err && err.stack ? err.stack : err);
		throw err;
	}
}

// Error handling middleware (should be last)
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

module.exports = app;