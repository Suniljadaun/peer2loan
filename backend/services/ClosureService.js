const Group = require('../models/Group');
const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const Payout = require('../models/Payout');
const AuditLog = require('../models/AuditLog');
const Member = require('../models/Member');
const ReportService = require('./ReportService');
const AuditLogService = require('./AuditLogService');

class ClosureService {
    static async closeGroup(groupId) {
        const group = await Group.findById(groupId);
        if (!group) throw new Error('Group not found');

        // 1. Update Status
        group.status = 'CLOSED';
        group.closedAt = new Date();
        await group.save();

        // 2. Finalize Member Net Positions (Double Check)
        // In a real app, we might re-calculate everything from scratch to ensure integrity.
        // For now, we assume the running tally is correct but we could log a final snapshot.

        // 3. Generate Closure Audit Log
        await AuditLogService.log(
            'GROUP_CLOSED',
            null, // System action
            groupId,
            groupId,
            'Group',
            { closedAt: group.closedAt },
            { before: { status: 'ACTIVE' }, after: { status: 'CLOSED' } }
        );

        console.log(`Group ${group.name} (${groupId}) has been CLOSED.`);
        return group;
    }

    static async generateAuditPack(groupId) {
        // Aggregate all data for the "Audit Pack"
        const group = await Group.findById(groupId).populate('members', 'name email netPosition');
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });
        const payments = await Payment.find({ groupId }).populate('memberId', 'name');
        const payouts = await Payout.find({ groupId }).populate('recipientId', 'name');
        const auditLogs = await AuditLog.find({ groupId }).sort({ timestamp: 1 }).populate('actorId', 'name');

        // In a real app, we would generate a PDF or ZIP here.
        // For this environment, we'll return a JSON structure that the frontend can render or download.
        return {
            groupSummary: {
                name: group.name,
                status: group.status,
                startDate: group.startDate,
                closedAt: group.closedAt,
                members: group.members.map(m => ({
                    name: m.name,
                    email: m.email,
                    finalNetPosition: m.netPosition
                }))
            },
            cycles,
            payments,
            payouts,
            auditLogs
        };
    }
}

module.exports = ClosureService;
