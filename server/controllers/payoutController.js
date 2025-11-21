const Payout = require('../models/Payout');
const Cycle = require('../models/Cycle');
const GroupMember = require('../models/GroupMember');
const AuditLog = require('../models/AuditLog');

exports.recordPayout = async (req, res) => {
    try {
        const { cycle_id, group_id, recipient_id, amount, proof_url } = req.body;
        const payout = await Payout.create({ cycle_id, group_id, recipient_id, amount, payout_date: new Date(), proof_url, status: 'completed' });

        // Update cycle
        await Cycle.findByIdAndUpdate(cycle_id, { status: 'completed', payout_recipient: recipient_id, completed_at: new Date() });

        // Mark recipient as having received payout in GroupMember
        await GroupMember.findOneAndUpdate({ group_id, user_id: recipient_id }, { received_payout: true });

        // Audit log
        await AuditLog.create({ group_id, cycle_id, action: 'PAYOUT_COMPLETED', actor_id: req.user ? req.user._id : null, details: { recipient_id, amount } });

        return res.status(201).json(payout);
    } catch (error) {
        console.error('recordPayout error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.undoPayout = async (req, res) => {
    try {
        const payoutId = req.params.id;
        const payout = await Payout.findById(payoutId);
        if (!payout) return res.status(404).json({ message: 'Payout not found' });

        // Revert cycle and group member
        await Cycle.findByIdAndUpdate(payout.cycle_id, { status: 'in_progress', completed_at: null });
        await GroupMember.findOneAndUpdate({ group_id: payout.group_id, user_id: payout.recipient_id }, { received_payout: false });

        payout.status = 'failed';
        await payout.save();

        await AuditLog.create({ group_id: payout.group_id, cycle_id: payout.cycle_id, action: 'PAYOUT_REVERTED', actor_id: req.user ? req.user._id : null, details: { payoutId } });

        return res.json({ message: 'Payout reverted', payout });
    } catch (error) {
        console.error('undoPayout error', error);
        return res.status(500).json({ message: error.message });
    }
};
