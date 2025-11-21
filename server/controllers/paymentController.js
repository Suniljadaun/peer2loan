const Payment = require('../models/Payment');
const Cycle = require('../models/Cycle');
const GroupMember = require('../models/GroupMember');

exports.submitPayment = async (req, res) => {
    try {
        // support multipart/form-data upload via multer (file field: 'proof')
        const { cycle_id, group_id } = req.body;
        const amount = req.body.amount ? Number(req.body.amount) : 0;
        const member_id = req.user._id;
        let proof_url = req.body.proof_url;
        if (req.file) {
            // store relative path to uploaded file served at /uploads/<filename>
            proof_url = `/uploads/${req.file.filename}`;
        }

        const payment = await Payment.create({
            cycle_id,
            member_id,
            group_id,
            amount,
            proof_url,
            status: 'pending',
            payment_date: new Date(),
        });
        return res.status(201).json(payment);
    } catch (error) {
        console.error('submitPayment error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.listPaymentsForCycle = async (req, res) => {
    try {
        const payments = await Payment.find({ cycle_id: req.params.cycleId }).populate('member_id');
        return res.json(payments);
    } catch (error) {
        console.error('listPaymentsForCycle error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.approvePayment = async (req, res) => {
    try {
        const payment = await Payment.findById(req.params.paymentId);
        if (!payment) return res.status(404).json({ message: 'Payment not found' });
        payment.status = 'paid';
        await payment.save();

        // update GroupMember totals
        await GroupMember.findOneAndUpdate({ group_id: payment.group_id, user_id: payment.member_id }, { $inc: { total_paid: payment.amount } });

        return res.json(payment);
    } catch (error) {
        console.error('approvePayment error', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.rejectPayment = async (req, res) => {
    try {
        const payment = await Payment.findById(req.params.paymentId);
        if (!payment) return res.status(404).json({ message: 'Payment not found' });
        payment.status = 'rejected';
        await payment.save();
        return res.json(payment);
    } catch (error) {
        console.error('rejectPayment error', error);
        return res.status(500).json({ message: error.message });
    }
};
