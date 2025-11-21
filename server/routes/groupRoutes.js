// server/routes/groupRoutes.js
const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
    createGroup,
    getGroups,
    getGroupById,
    updateGroup,
    deleteGroup,
    addMemberToGroup,
    removeMemberFromGroup
    , inviteMember, startGroup
} = require('../controllers/groupController');
const router = express.Router();

router.route('/')
    .post(protect, authorize('admin'), createGroup)
    .get(protect, getGroups); // Members can view their groups, admin can view all

router.route('/:id')
    .get(protect, getGroupById)
    .put(protect, authorize('organizer','admin'), updateGroup)
    .delete(protect, authorize('organizer','admin'), deleteGroup);

// Organizer invites a member
router.post('/:id/invite', protect, authorize('organizer','admin'), inviteMember);

// Organizer starts the group (generate turn order and cycles)
router.post('/:id/start', protect, authorize('organizer','admin'), startGroup);

router.route('/:id/members')
    .post(protect, authorize('organizer','admin'), addMemberToGroup); // Add member
router.route('/:groupId/members/:memberId')
    .delete(protect, authorize('organizer','admin'), removeMemberFromGroup); // Remove member

module.exports = router;