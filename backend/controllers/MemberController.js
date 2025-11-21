const Member = require('../models/Member');
const { generateToken } = require('../middleware/jwt');

exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !emailRegex.test(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Check if user already exists
        const existingMember = await Member.findOne({ email });
        if (existingMember) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // In real app, hash password here
        const member = new Member({ name, email, password });
        await member.save();

        // Generate token
        const token = generateToken(member);

        res.status(201).json({
            message: 'Registration successful',
            token,
            user: member
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find member with password field included
        const member = await Member.findOne({ email }).select('+password');
        if (!member) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Compare password
        const isMatch = await member.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Generate token
        const token = generateToken(member);

        // Remove password before sending response
        const memberResponse = member.toObject();
        delete memberResponse.password;

        res.json({
            message: 'Login successful',
            token,
            user: memberResponse
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getProfile = async (req, res) => {
    try {
        const member = await Member.findById(req.userId)
            .select('-password')
            .populate('groups', 'name'); // Populate groups with just their names
        if (!member) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(member);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile', message: error.message });
    }
};

exports.getAllMembers = async (req, res) => {
    try {
        const members = await Member.find().select('-password');
        res.json(members);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.clearArrears = async (req, res) => {
    try {
        const { id: memberId } = req.params;
        const adminId = req.userId;
        const PaymentService = require('../services/PaymentService');

        // Verify Admin
        // Ideally we check if admin belongs to the group of the arrear, but here we just check if caller is admin of *some* group or system admin.
        // For simplicity, assuming caller is admin.

        const count = await PaymentService.clearArrears(memberId, adminId);
        res.json({ message: `Cleared ${count} arrears` });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.confirmMembership = async (req, res) => {
    try {
        const { groupId } = req.params;
        const memberId = req.userId;

        const member = await Member.findById(memberId);
        const Group = require('../models/Group');
        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        if (!group.members.includes(memberId)) {
            return res.status(400).json({ error: 'Member not in group' });
        }

        // Update member status to ACTIVE (confirmed)
        member.status = 'ACTIVE';
        if (!member.joinedAt) {
            member.joinedAt = new Date();
        }
        await member.save();

        res.json({ message: 'Membership confirmed', member });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
