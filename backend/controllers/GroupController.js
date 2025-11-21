const Group = require('../models/Group');
const Member = require('../models/Member');
const CycleService = require('../services/CycleService');

exports.createGroup = async (req, res) => {
    try {
        const { name, contributionAmount, totalCycles, rules } = req.body;
        const adminId = req.userId;

        // Input validation
        if (!name || name.trim() === '') {
            return res.status(400).json({ error: 'Group name is required' });
        }

        if (name.length > 200) {
            return res.status(400).json({ error: 'Group name is too long (max 200 characters)' });
        }

        if (!contributionAmount || contributionAmount <= 0) {
            return res.status(400).json({ error: 'Contribution amount must be a positive number' });
        }

        if (!totalCycles || totalCycles <= 0) {
            return res.status(400).json({ error: 'Total cycles must be a positive number' });
        }

        // Validate rules if provided
        const groupRules = {
            penaltyRate: 0,
            penaltyType: 'FIXED',
            gracePeriodDays: 3,
            paymentWindowDays: 5,
            payoutOrder: 'FIXED'
        };

        if (rules) {
            if (rules.penaltyRate !== undefined && rules.penaltyRate < 0) {
                return res.status(400).json({ error: 'Penalty rate cannot be negative' });
            }
            if (rules.gracePeriodDays !== undefined && rules.gracePeriodDays < 0) {
                return res.status(400).json({ error: 'Grace period cannot be negative' });
            }
            if (rules.paymentWindowDays !== undefined && rules.paymentWindowDays < 1) {
                return res.status(400).json({ error: 'Payment window must be at least 1 day' });
            }

            Object.assign(groupRules, rules);
        }

        const group = new Group({
            name: name.trim(),
            contributionAmount,
            totalCycles,
            adminId,
            members: [adminId],
            status: 'PLANNING',
            rules: groupRules
        });

        await group.save();

        // Add group to member
        await Member.findByIdAndUpdate(adminId, { $push: { groups: group._id } });

        res.status(201).json(group);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getGroup = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id).populate('members', 'name email');
        if (!group) return res.status(404).json({ error: 'Group not found' });
        res.json(group);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.addMember = async (req, res) => {
    const { id } = req.params;
    const { email } = req.body;

    try {
        const userId = req.userId;

        const group = await Group.findById(id);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        // Authorization: Only admin can add members
        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only group admin can add members' });
        }

        if (group.status !== 'PLANNING') {
            return res.status(400).json({ error: 'Cannot add members to non-planning group' });
        }

        const member = await Member.findOne({ email });
        if (!member) {
            return res.status(404).json({ error: 'Member not found' });
        }

        if (group.members.includes(member._id)) {
            return res.status(400).json({ error: 'Member already in group' });
        }

        group.members.push(member._id);
        await group.save();

        await Member.findByIdAndUpdate(member._id, { $push: { groups: group._id } });

        res.json(group);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.startGroup = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;

        const group = await Group.findById(id);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        // Authorization: Only admin can start group
        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only group admin can start the group' });
        }

        if (group.status !== 'PLANNING') {
            return res.status(400).json({ error: 'Group already started' });
        }

        group.status = 'ACTIVE';
        group.startDate = new Date();
        group.currentCycle = 1;
        await group.save();

        // Generate Cycles
        const cycles = await CycleService.generateAllCycles(group._id);

        // Notify Members
        const NotificationService = require('../services/NotificationService');
        for (const memberId of group.members) {
            await NotificationService.createNotification(
                memberId,
                'CYCLE_START',
                'Group Started',
                `Group ${group.name} has started. Cycle 1 is now active.`
            );
        }

        res.json({ message: 'Group started', cycles });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.generateInviteLink = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        if (group.adminId.toString() !== req.userId.toString()) {
            return res.status(403).json({ error: 'Only admin can generate invite link' });
        }

        if (!group.inviteToken) {
            group.generateInviteToken();
            await group.save();
        }

        const inviteUrl = `${process.env.FRONTEND_URL || 'http://localhost:5000'}/#/join/${group.inviteToken}`;
        res.json({ inviteToken: group.inviteToken, inviteUrl });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.joinViaInvite = async (req, res) => {
    try {
        const { token } = req.params;
        const group = await Group.findOne({ inviteToken: token });

        if (!group) return res.status(404).json({ error: 'Invalid invitation link' });

        // Check for expiry
        if (group.inviteTokenExpiresAt && new Date() > group.inviteTokenExpiresAt) {
            return res.status(400).json({ error: 'Invitation link has expired' });
        }

        if (group.status !== 'PLANNING') {
            return res.status(400).json({ error: 'Cannot join a group that has already started or ended' });
        }

        if (group.members.includes(req.user._id)) {
            return res.status(400).json({ error: 'You are already a member of this group' });
        }

        group.members.push(req.user._id);
        await group.save();

        await Member.findByIdAndUpdate(req.user._id, { $push: { groups: group._id } });

        res.json({ message: 'Successfully joined group', group });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getUserGroups = async (req, res) => {
    try {
        const groups = await Group.find({ members: req.userId }).populate('members', 'name email');
        res.json(groups);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getGroupDetails = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id).populate('members', 'name email');
        if (!group) return res.status(404).json({ error: 'Group not found' });
        res.json(group);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};




exports.removeMember = async (req, res) => {
    try {
        const { id, memberId } = req.params;
        const userId = req.userId;

        const group = await Group.findById(id);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        // Authorization: Only admin can remove members
        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only group admin can remove members' });
        }

        // Cannot remove self (admin)
        if (memberId === group.adminId.toString()) {
            return res.status(400).json({ error: 'Admin cannot remove themselves' });
        }

        if (group.status !== 'PLANNING') {
            return res.status(400).json({ error: 'Cannot remove members after group has started' });
        }

        // Remove from group.members
        group.members = group.members.filter(m => m.toString() !== memberId);
        await group.save();

        // Remove group from member.groups
        await Member.findByIdAndUpdate(memberId, { $pull: { groups: group._id } });

        res.json({ message: 'Member removed successfully', group });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
