const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');

// Simple audit pack JSON for a group
router.get('/group/:groupId/audit', protect, async (req, res) => {
    const cycles = await Cycle.find({ group_id: req.params.groupId });
    const payments = await Payment.find({ group_id: req.params.groupId });
    return res.json({ cycles, payments });
});

module.exports = router;
