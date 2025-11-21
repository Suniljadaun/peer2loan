const CycleService = require('../services/CycleService');
const Cycle = require('../models/Cycle');

exports.getCycles = async (req, res) => {
    try {
        // Lazy check for auto-opening cycles
        await CycleService.checkAndOpenCycles(req.params.id);

        const cycles = await Cycle.find({ groupId: req.params.id }).populate('payoutRecipient', 'name email');
        res.json(cycles);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.openCycle = async (req, res) => {
    try {
        // Get cycle to find group and check admin
        const Cycle = require('../models/Cycle');
        const Group = require('../models/Group');

        const cycle = await Cycle.findById(req.params.id);
        if (!cycle) return res.status(404).json({ error: 'Cycle not found' });

        const group = await Group.findById(cycle.groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        // Check admin permission
        if (req.user.role !== 'ADMIN' && group.adminId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Only group admin can manually open cycles' });
        }

        const result = await CycleService.openCycle(req.params.id);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.completeCycle = async (req, res) => {
    try {
        const cycle = await CycleService.completeCycle(req.params.id);
        res.json(cycle);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.swapTurns = async (req, res) => {
    try {
        const { cycleId1, cycleId2 } = req.body;
        const userId = req.userId;

        // Get one of the cycles to find the group
        const Cycle = require('../models/Cycle');
        const cycle = await Cycle.findById(cycleId1);
        if (!cycle) return res.status(404).json({ error: 'Cycle not found' });

        // Check admin permission
        const Group = require('../models/Group');
        const group = await Group.findById(cycle.groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only admin can swap turns' });
        }

        // Perform swap
        const result = await CycleService.swapTurns(cycleId1, cycleId2);

        // Log audit
        const AuditLogService = require('../services/AuditLogService');
        await AuditLogService.log(
            'TURN_SWAP',
            userId,
            cycle.groupId,
            cycleId1,
            'Cycle',
            { cycleId1, cycleId2 },
            { before: { cycle1Recipient: cycle.payoutRecipient }, after: { swapped: true } }
        );

        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.makePayment = async (req, res) => {
    try {
        const PaymentService = require('../services/PaymentService');
        const { amount, transactionReference } = req.body;
        // Use uploaded file path if available, otherwise fallback to body (for testing/legacy)
        const proofUrl = req.file ? req.file.path : req.body.proofUrl;

        if (!proofUrl) {
            return res.status(400).json({ error: 'Payment proof is required' });
        }
        const cycleId = req.params.id;
        const memberId = req.userId;

        // Need groupId for PaymentService
        const cycle = await Cycle.findById(cycleId);
        if (!cycle) return res.status(404).json({ error: 'Cycle not found' });

        const result = await PaymentService.processPayment({
            groupId: cycle.groupId,
            cycleId,
            memberId,
            amount,
            transactionReference,
            proofUrl
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Payment Creation Error:', error);
        if (error.code === 'DUPLICATE_PAYMENT' || error.code === 'DUPLICATE_REFERENCE') {
            return res.status(409).json({ error: error.message });
        }
        res.status(400).json({ error: error.message });
    }
};

exports.checkArrears = async (req, res) => {
    try {
        const { id: cycleId } = req.params;
        const PaymentService = require('../services/PaymentService');
        const count = await PaymentService.generateArrears(cycleId);
        res.json({ message: `Generated ${count} arrears` });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.reassignTurn = async (req, res) => {
    try {
        const { id: cycleId } = req.params;
        const { newRecipientId } = req.body;
        const userId = req.userId;

        const CycleService = require('../services/CycleService');
        const result = await CycleService.reassignTurn(cycleId, newRecipientId, userId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getDashboard = async (req, res) => {
    try {
        const CycleService = require('../services/CycleService');
        const dashboard = await CycleService.getDashboard(req.params.id);
        res.json(dashboard);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
