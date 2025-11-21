const PayoutService = require('../services/PayoutService');
const CycleService = require('../services/CycleService'); // To trigger next cycle
const Group = require('../models/Group');

exports.createPayout = async (req, res) => {
    try {
        const { groupId, cycleId, recipientId, amount, notes } = req.body;
        const userId = req.userId;

        // Auth check
        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });
        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only admin can initiate payout' });
        }

        const payout = await PayoutService.createPayout({
            groupId,
            cycleId,
            recipientId,
            amount,
            notes
        });

        res.status(201).json(payout);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.executePayout = async (req, res) => {
    try {
        const { id: cycleId } = req.params; // It's cycleId from route /cycles/:id/payout
        const { transactionReference, proofUrl, recipientId, amount } = req.body;
        const userId = req.userId;

        // 1. Find Cycle to get details
        const Cycle = require('../models/Cycle');
        const Payout = require('../models/Payout');

        const cycle = await Cycle.findById(cycleId);
        console.log(`PayoutController: Executing payout for cycleId: ${cycleId}`);
        if (!cycle) {
            console.log('PayoutController: Cycle not found');
            return res.status(404).json({ error: 'Cycle not found' });
        }
        console.log(`PayoutController: Found cycle ${cycle._id}, status: ${cycle.status}`);

        // Verify Admin Permissions
        const Group = require('../models/Group');
        const group = await Group.findById(cycle.groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only admin can execute payout' });
        }

        // 2. Check if payout exists
        let payout = await Payout.findOne({ cycleId });

        // Validation: Check if cycle is ready for payout
        if (cycle.status !== 'READY_FOR_PAYOUT') {
            return res.status(400).json({ error: 'Pot incomplete: Cycle is not ready for payout' });
        }

        // 3. If not exists, create it (Auto-create for simple flow)
        if (!payout) {
            // Use recipientId from request body if provided (override), otherwise use scheduled
            const finalRecipientId = recipientId || cycle.payoutRecipient;
            const payoutAmount = amount || cycle.collectedAmount;

            payout = await PayoutService.createPayout({
                groupId: cycle.groupId,
                cycleId: cycle._id,
                recipientId: finalRecipientId,
                amount: payoutAmount,
                notes: recipientId ? 'Auto-created with admin override' : 'Auto-created during execution'
            });
        }

        // 4. Execute Payout
        const executedPayout = await PayoutService.executePayout(payout._id, userId, transactionReference, proofUrl);

        // 5. Trigger next cycle activation (handled in service but good to ensure)
        // Service already calls CycleService.completeCycle

        res.json(executedPayout);
    } catch (error) {
        console.error('Payout Execution Error:', error);
        res.status(400).json({ error: error.message });
    }
};

exports.executePayoutById = async (req, res) => {
    try {
        const { id: payoutId } = req.params;
        const { transactionReference, proofUrl: bodyProofUrl } = req.body;
        const userId = req.userId;

        // Handle File Upload
        let proofUrl = bodyProofUrl;
        let proofHash = null;
        if (req.file) {
            proofUrl = req.file.path;
            // Calculate hash
            const crypto = require('crypto');
            const fs = require('fs');
            const fileBuffer = fs.readFileSync(req.file.path);
            const hashSum = crypto.createHash('sha256');
            hashSum.update(fileBuffer);
            proofHash = hashSum.digest('hex');
        }

        if (!transactionReference) {
            return res.status(400).json({ error: 'Transaction reference is required' });
        }

        // Verify Admin Permissions
        const Payout = require('../models/Payout');
        const Group = require('../models/Group');

        const payout = await Payout.findById(payoutId);
        if (!payout) return res.status(404).json({ error: 'Payout not found' });

        const group = await Group.findById(payout.groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only admin can execute payout' });
        }

        // Execute
        const executedPayout = await PayoutService.executePayout(payoutId, userId, transactionReference, proofUrl, proofHash);

        res.json(executedPayout);
    } catch (error) {
        console.error('Payout Execution Error:', error);
        if (error.message === 'Payout already completed') {
            return res.status(409).json({ error: error.message });
        }
        res.status(400).json({ error: error.message });
    }
};

exports.getPayouts = async (req, res) => {
    try {
        const payouts = await PayoutService.getPayouts(req.params.groupId);
        res.json(payouts);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
