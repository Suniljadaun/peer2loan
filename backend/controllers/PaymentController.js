const PaymentService = require('../services/PaymentService');
const Payment = require('../models/Payment');
const Cycle = require('../models/Cycle');
const Group = require('../models/Group');

exports.makePayment = async (req, res) => {
    try {
        const { groupId, amount, transactionReference, cycleId } = req.body;

        // Input validation
        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Amount must be positive' });
        }
        if (!transactionReference) {
            return res.status(400).json({ error: 'Transaction reference is required' });
        }

        // Check for duplicate transaction reference
        const existingPayment = await Payment.findOne({ transactionReference });
        if (existingPayment) {
            return res.status(409).json({ error: 'Duplicate transaction reference' });
        }

        // If cycleId is not provided, try to find the active cycle for the group
        let targetCycleId = cycleId;
        if (!targetCycleId) {
            const activeCycle = await Cycle.findOne({ groupId, status: 'ACTIVE' });
            if (!activeCycle) {
                return res.status(400).json({ error: 'No active cycle found for this group' });
            }
            targetCycleId = activeCycle._id;
        }

        const result = await PaymentService.processPayment({
            groupId,
            cycleId: targetCycleId,
            memberId: req.userId,
            amount,
            transactionReference
        });

        res.status(201).json(result);
    } catch (error) {
        console.error('Payment Error:', error);
        if (error.code === 11000) {
            return res.status(409).json({ error: 'Duplicate transaction reference' });
        }
        res.status(500).json({ error: error.message });
    }
};

exports.verifyPayment = async (req, res) => {
    try {
        const paymentId = req.params.id;
        const { status } = req.body;
        const userId = req.userId;

        // Check for open disputes on this payment
        const Dispute = require('../models/Dispute');
        const mongoose = require('mongoose');
        const openDispute = await Dispute.findOne({
            targetId: new mongoose.Types.ObjectId(paymentId),
            targetModel: 'Payment',
            status: 'OPEN'
        });

        if (openDispute) {
            return res.status(423).json({
                error: 'Cannot verify payment while dispute is open',
                disputeId: openDispute._id
            });
        }

        const payment = await Payment.findById(paymentId);
        // Check if user is admin of the group
        const group = await Group.findById(payment.groupId);
        if (!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        if (group.adminId.toString() !== userId.toString()) {
            return res.status(403).json({ error: 'Only group admin can verify payments' });
        }

        const verifiedPayment = await PaymentService.verifyPayment(paymentId, userId);
        res.json(verifiedPayment);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getCyclePayments = async (req, res) => {
    try {
        const payments = await PaymentService.getCyclePayments(req.params.cycleId);
        res.json(payments);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getPayments = async (req, res) => {
    try {
        const payments = await Payment.find({ groupId: req.params.groupId }).populate('memberId', 'name email');
        res.json(payments);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.getPaymentsByCycle = async (req, res) => {
    try {
        const Payment = require('../models/Payment');
        const payments = await Payment.find({ cycleId: req.params.id }).populate('memberId', 'name email');
        res.json(payments);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
