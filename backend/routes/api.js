const express = require('express');
const router = express.Router();

const { authenticate } = require('../middleware/jwt');
const { requireAdmin } = require('../middleware/roles');

const MemberController = require('../controllers/MemberController');
const GroupController = require('../controllers/GroupController');
const CycleController = require('../controllers/CycleController');
const PaymentController = require('../controllers/PaymentController');

const PayoutCtrl = require('../controllers/PayoutController');
const PenaltyController = require('../controllers/PenaltyController');
const DisputeController = require('../controllers/DisputeController');
const LedgerController = require('../controllers/LedgerController');
const ReportController = require('../controllers/ReportController');
const NotificationController = require('../controllers/NotificationController');
const AuditLogController = require('../controllers/AuditLogController');
const ClosureController = require('../controllers/ClosureController');
const uploadMiddleware = require('../middleware/fileUpload');

// Member Routes
router.post('/register', MemberController.register);
router.post('/login', MemberController.login);
router.get('/profile', authenticate, MemberController.getProfile);
router.post('/groups/:groupId/confirm-membership', authenticate, MemberController.confirmMembership);
router.get('/members', authenticate, MemberController.getAllMembers);

// Group Routes
router.post('/groups', authenticate, GroupController.createGroup);
router.get('/groups', authenticate, GroupController.getUserGroups);
router.get('/groups/:id', authenticate, GroupController.getGroupDetails);
router.post('/groups/:id/start', authenticate, requireAdmin, GroupController.startGroup);
router.post('/groups/:id/invite', authenticate, requireAdmin, GroupController.generateInviteLink);
router.post('/groups/:id/members', authenticate, GroupController.addMember);
router.delete('/groups/:id/members/:memberId', authenticate, requireAdmin, GroupController.removeMember);
router.post('/groups/join/:token', authenticate, GroupController.joinViaInvite);



// Cycle Routes
router.put('/cycles/:id/open', authenticate, CycleController.openCycle);
router.post('/cycles/:id/payout', authenticate, PayoutCtrl.executePayout); // Legacy/Cycle-based
router.post('/payouts/:id/execute', authenticate, uploadMiddleware, PayoutCtrl.executePayoutById); // New/Payout-based
router.get('/groups/:id/cycles', authenticate, CycleController.getCycles);
router.get('/cycles/:id/payments', authenticate, PaymentController.getPaymentsByCycle);
router.post('/cycles/:id/pay', authenticate, uploadMiddleware, CycleController.makePayment);
router.post('/cycles/swap-turns', authenticate, CycleController.swapTurns);
router.put('/cycles/:id/reassign', authenticate, CycleController.reassignTurn);
router.post('/payments/:id/verify', authenticate, PaymentController.verifyPayment);
router.post('/cycles/:id/check-arrears', authenticate, CycleController.checkArrears);
router.get('/cycles/:id/dashboard', authenticate, CycleController.getDashboard);

// Penalty Routes
router.get('/groups/:groupId/penalties', authenticate, PenaltyController.getPenalties);
router.post('/penalties/:id/waive', authenticate, PenaltyController.waivePenalty);
router.patch('/members/:id/arrears/clear', authenticate, MemberController.clearArrears);
router.post('/penalties/check-all', authenticate, async (req, res) => {
    try {
        const PenaltyCheckerService = require('../services/PenaltyCheckerService');
        await PenaltyCheckerService.checkAndApplyPenalties();
        res.json({ message: 'Penalty check completed successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/cycles/:id/check-penalties', authenticate, requireAdmin, async (req, res) => {
    try {
        const PenaltyCheckerService = require('../services/PenaltyCheckerService');
        const result = await PenaltyCheckerService.checkCycleById(req.params.id);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});


// Dispute Routes
router.post('/disputes', authenticate, DisputeController.raiseDispute);
router.get('/groups/:groupId/disputes', authenticate, DisputeController.getDisputes);
router.post('/disputes/:id/resolve', authenticate, DisputeController.resolveDispute);

// Ledger Routes
router.get('/groups/:groupId/ledger', authenticate, LedgerController.getLedger);
router.get('/members/:id/ledger', authenticate, LedgerController.getMemberLedger);

// Report Routes
router.get('/groups/:groupId/export/csv', authenticate, ReportController.downloadCSV);
router.get('/groups/:groupId/export/ical', authenticate, ReportController.downloadICal);
router.get('/groups/:groupId/export', authenticate, ReportController.exportGroupData);
router.get('/groups/:groupId/print', authenticate, ReportController.printView);
router.post('/groups/:groupId/webhook', authenticate, requireAdmin, ReportController.triggerWebhook);

// Notification Routes
router.get('/notifications', authenticate, NotificationController.getNotifications);
router.post('/notifications/:id/read', authenticate, NotificationController.markAsRead);
router.post('/notifications/read-all', authenticate, NotificationController.markAllAsRead);

// Audit Log Routes
router.get('/groups/:groupId/audit-logs', authenticate, requireAdmin, AuditLogController.getLogs);

// Closure Routes
router.get('/groups/:groupId/audit-pack', authenticate, ClosureController.getAuditPack);

module.exports = router;
