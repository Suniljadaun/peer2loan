const LedgerService = require('../services/LedgerService');

exports.getLedger = async (req, res) => {
    try {
        const ledger = await LedgerService.getGroupLedger(req.params.groupId);
        res.json(ledger);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getMemberLedger = async (req, res) => {
    try {
        const ledger = await LedgerService.getMemberLedger(req.params.id);
        res.json(ledger);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
