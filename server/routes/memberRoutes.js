const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { acceptInvite, getMembersForGroup } = require('../controllers/memberController');

router.post('/accept', protect, acceptInvite);
router.get('/group/:groupId', protect, getMembersForGroup);

module.exports = router;
