const Penalty = require('../models/Penalty');
const Arrear = require('../models/Arrear');
const Group = require('../models/Group');
const Member = require('../models/Member');

class PenaltyService {
    static async createPenalty(data) {
        const penalty = new Penalty(data);
        await penalty.save();
        return penalty;
    }

    static async getPenalties(groupId) {
        return await Penalty.find({ groupId }).populate('memberId', 'name email').populate('cycleId', 'cycleNumber');
    }

    static async waivePenalty(penaltyId, adminId) {
        const penalty = await Penalty.findById(penaltyId);
        if (!penalty) throw new Error('Penalty not found');

        const group = await Group.findById(penalty.groupId);
        if (!group) throw new Error('Group not found');

        if (group.adminId.toString() !== adminId.toString()) {
            throw new Error('Unauthorized: Only group admin can waive penalties');
        }

        penalty.status = 'WAIVED';
        await penalty.save();

        const AuditLogService = require('./AuditLogService');
        await AuditLogService.log(
            'PENALTY_WAIVED',
            adminId,
            penalty.groupId,
            penalty._id,
            'Penalty',
            { amount: penalty.amount },
            { before: { status: 'PENDING' }, after: { status: 'WAIVED' } }
        );
        return penalty;
    }

    static async createArrear(data) {
        const arrear = new Arrear(data);
        await arrear.save();
        return arrear;
    }

    static async getArrears(groupId) {
        return await Arrear.find({ groupId }).populate('memberId', 'name email').populate('cycleId', 'cycleNumber');
    }

    static async clearArrear(arrearId, adminId) {
        const arrear = await Arrear.findById(arrearId);
        if (!arrear) throw new Error('Arrear not found');

        arrear.status = 'CLEARED';
        arrear.clearedAt = new Date();
        arrear.clearedBy = adminId;
        await arrear.save();

        // Update Member ledger (Arrear clearance is effectively a payment or forgiveness, 
        // but usually it means they paid it off. If they paid, we should probably record a payment?
        // For now, just mark cleared.)

        return arrear;
    }
}

module.exports = PenaltyService;
