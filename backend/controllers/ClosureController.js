const ClosureService = require('../services/ClosureService');

exports.getAuditPack = async (req, res) => {
    try {
        const pack = await ClosureService.generateAuditPack(req.params.groupId);
        res.json(pack);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.closeGroup = async (req, res) => {
    try {
        const ClosureService = require('../services/ClosureService');
        const result = await ClosureService.closeGroup(req.params.id);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
