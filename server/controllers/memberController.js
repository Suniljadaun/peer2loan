const GroupMember = require('../models/GroupMember');
const Group = require('../models/Group');

exports.acceptInvite = async (req, res) => {
    try {
        const { token, group_id, user_id } = req.body;

        let gid = group_id;

        // If token provided, resolve invite
        if (token) {
            const Invite = require('../models/Invite');
            const invite = await Invite.findOne({ token });
            if (!invite) return res.status(404).json({ message: 'Invite not found' });
            if (invite.expires_at && invite.expires_at < new Date()) {
                invite.status = 'expired';
                await invite.save();
                return res.status(410).json({ message: 'Invite expired' });
            }
            gid = invite.group_id;
            // mark invite accepted
            invite.status = 'accepted';
            await invite.save();
        }

        if (!gid || !user_id) return res.status(400).json({ message: 'group_id and user_id (or token) required' });

        // Mark pending member as active (or create)
        let gm = await GroupMember.findOne({ group_id: gid, user_id });
        if (!gm) {
            gm = await GroupMember.create({ group_id: gid, user_id, status: 'active', join_date: new Date() });
            await Group.findByIdAndUpdate(gid, { $addToSet: { turn_order: user_id } });
        } else {
            gm.status = 'active';
            await gm.save();
        }
        return res.json(gm);
    } catch (error) {
        console.error('acceptInvite error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getMembersForGroup = async (req, res) => {
    try {
        const members = await GroupMember.find({ group_id: req.params.groupId }).populate('user_id');
        return res.json(members);
    } catch (error) {
        console.error('getMembersForGroup error', error);
        return res.status(500).json({ message: error.message });
    }
};
