const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');

router.get('/me', protect, async (req, res) => {
    res.json(req.user);
});

// Admin: list users
router.get('/', protect, authorize('admin'), async (req, res) => {
    const users = await User.find();
    res.json(users);
});

module.exports = router;
