const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { recordPayout, undoPayout } = require('../controllers/payoutController');

router.post('/', protect, authorize('organizer','admin'), recordPayout);
router.post('/:id/undo', protect, authorize('organizer','admin'), undoPayout);

module.exports = router;
