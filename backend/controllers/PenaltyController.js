const PenaltyService = require('../services/PenaltyService');
const Group = require('../models/Group');

exports.getPenalties = async (req, res) => {
    try {
        const penalties = await PenaltyService.getPenalties(req.params.groupId);
        res.json(penalties);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.waivePenalty = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        // Add admin check logic here if needed, or rely on middleware/service
        const penalty = await PenaltyService.waivePenalty(id, userId);
        res.json(penalty);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getArrears = async (req, res) => {
    try {
        const arrears = await PenaltyService.getArrears(req.params.groupId);
        res.json(arrears);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.clearArrear = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        const arrear = await PenaltyService.clearArrear(id, userId);
        res.json(arrear);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
