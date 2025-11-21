const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Invite = require('../models/Invite');
const Cycle = require('../models/Cycle');
const crypto = require('crypto');

function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Create a new group (organizer)
exports.createGroup = async (req, res) => {
    try {
        const { name, currency, monthly_contribution, num_members, start_month, turn_order_policy, rules } = req.body;
        const group = await Group.create({
            name,
            groupName: name,
            currency: currency || 'INR',
            monthly_contribution,
            num_members,
            start_month,
            turn_order_policy: turn_order_policy || 'fixed',
            rules: rules || {},
            organizer_id: req.user._id,
            status: 'pending'
        });

        return res.status(201).json(group);
    } catch (error) {
        console.error('createGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getGroups = async (req, res) => {
    try {
        // if admin, return all, else return groups the user belongs to or organizes
        if (req.user && req.user.roles && req.user.roles.includes('admin')) {
            const groups = await Group.find();
            return res.json(groups);
        }

        const memberGroups = await Group.find({ $or: [{ organizer_id: req.user._id }, { turn_order: req.user._id }] });
        return res.json(memberGroups);
    } catch (error) {
        console.error('getGroups error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getGroupById = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id).populate('turn_order organizer_id');
        if (!group) return res.status(404).json({ message: 'Group not found' });
        return res.json(group);
    } catch (error) {
        console.error('getGroupById error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.updateGroup = async (req, res) => {
    try {
        const updated = await Group.findByIdAndUpdate(req.params.id, req.body, { new: true });
        return res.json(updated);
    } catch (error) {
        console.error('updateGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.deleteGroup = async (req, res) => {
    try {
        await Group.findByIdAndDelete(req.params.id);
        return res.json({ message: 'Group deleted' });
    } catch (error) {
        console.error('deleteGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.addMemberToGroup = async (req, res) => {
    try {
        const groupId = req.params.id;
        const { user_id } = req.body;
        // create GroupMember entry
        const gm = await GroupMember.create({ group_id: groupId, user_id, status: 'active', join_date: new Date() });
    // Use $addToSet to avoid duplicate entries in turn_order
    await Group.findByIdAndUpdate(groupId, { $addToSet: { turn_order: user_id } });
        return res.status(201).json(gm);
    } catch (error) {
        console.error('addMemberToGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};

// Create an invite token for a user (by phone/email)
exports.inviteMember = async (req, res) => {
    try {
        const groupId = req.params.id;
        const { email, phone, expiresInDays } = req.body;
        const token = crypto.randomBytes(16).toString('hex');
        const invite = await Invite.create({ group_id: groupId, email, phone, token, expires_at: expiresInDays ? new Date(Date.now() + expiresInDays * 24*3600*1000) : null });
        // TODO: send SMS/Email with link containing token
        return res.status(201).json({ token: invite.token, inviteId: invite._id });
    } catch (error) {
        console.error('inviteMember error', error);
        return res.status(500).json({ message: error.message });
    }
};

// Start a group (organizer) - generate turn order (if randomized) and create cycles for duration
exports.startGroup = async (req, res) => {
    try {
        const groupId = req.params.id;
        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        if (group.status !== 'pending') return res.status(400).json({ message: 'Group already started or closed' });

        // Collect members from GroupMember entries if any, else use turn_order array
        const members = group.turn_order && group.turn_order.length ? group.turn_order.map(String) : [];
        if (group.num_members && members.length < group.num_members) {
            return res.status(400).json({ message: 'Not all members have joined yet' });
        }

        let finalOrder = members;
        if (group.turn_order_policy === 'randomized') {
            finalOrder = shuffleArray(members);
        }

        // Save the determined turn order
        group.turn_order = finalOrder;
        group.status = 'active';
        await group.save();

        // Generate cycles for duration_months
        const startMonth = group.start_month || new Date().toISOString().slice(0,7); // YYYY-MM
        const duration = group.duration_months || group.num_members;
        const [year, month] = startMonth.split('-').map(Number);
        for (let i = 0; i < duration; i++) {
            const m = month + i;
            const y = year + Math.floor((m - 1) / 12);
            const mm = ((m - 1) % 12) + 1;
            const monthStr = `${y.toString().padStart(4,'0')}-${mm.toString().padStart(2,'0')}`;
            await Cycle.create({ group_id: group._id, month: monthStr, status: 'pending', payout_recipient: finalOrder[i] || null });
        }

        return res.json({ message: 'Group started', turn_order: finalOrder });
    } catch (error) {
        console.error('startGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.removeMemberFromGroup = async (req, res) => {
    try {
        const { groupId, memberId } = req.params;
        await GroupMember.findOneAndUpdate({ group_id: groupId, user_id: memberId }, { status: 'removed' });
        await Group.findByIdAndUpdate(groupId, { $pull: { turn_order: memberId } });
        return res.json({ message: 'Member removed' });
    } catch (error) {
        console.error('removeMemberFromGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};
