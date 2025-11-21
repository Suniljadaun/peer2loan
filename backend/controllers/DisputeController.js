const DisputeService = require('../services/DisputeService');
const Group = require('../models/Group');

exports.createDispute = async (req, res) => {
    try {
        const { groupId, targetId, targetModel, reason } = req.body;
        const dispute = await DisputeService.createDispute({
            groupId,
            memberId: req.userId,
            targetId,
            targetModel,
            reason
        });
        res.status(201).json(dispute);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.resolveDispute = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, notes } = req.body;
        const userId = req.userId;

        // Add admin check here if needed

        const dispute = await DisputeService.resolveDispute(id, userId, status, notes);
        res.json(dispute);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getDisputes = async (req, res) => {
    try {
        const disputes = await DisputeService.getDisputes(req.params.groupId);
        res.json(disputes);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Alias for route compatibility
exports.raiseDispute = exports.createDispute;
