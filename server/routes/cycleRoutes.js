const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const Cycle = require('../models/Cycle');

// List cycles for a group
router.get('/group/:groupId', protect, async (req, res) => {
    const cycles = await Cycle.find({ group_id: req.params.groupId }).sort({ month: 1 });
    res.json(cycles);
});

// Organizer can open a pending cycle (mark in_progress)
router.post('/:id/open', protect, authorize('organizer','admin'), async (req, res) => {
    const cycle = await Cycle.findByIdAndUpdate(req.params.id, { status: 'in_progress' }, { new: true });
    res.json(cycle);
});

module.exports = router;
