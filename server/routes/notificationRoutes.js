const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Notification = require('../models/Notification');

router.get('/', protect, async (req, res) => {
    try {
        const notifications = await Notification.find({ user_id: req.user._id }).sort({ sent_at: -1 });
        return res.json(notifications);
    } catch (error) {
        console.error('get notifications error', error);
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
