const mongoose = require('mongoose');
const Group = require('./backend/models/Group');
const Cycle = require('./backend/models/Cycle');
const Payment = require('./backend/models/Payment');
const Member = require('./backend/models/Member');

mongoose.connect('mongodb://localhost:27018/peer2loan', { useNewUrlParser: true, useUnifiedTopology: true })
    .then(async () => {
        console.log('Connected to MongoDB');

        const members = await Member.find({});
        console.log('Members:', members.map(m => ({ id: m._id, email: m.email, name: m.name })));

        const groups = await Group.find({});
        console.log('Groups:', groups.map(g => ({ id: g._id, name: g.name })));

        if (groups.length > 0) {
            const group = groups[0];
            const cycles = await Cycle.find({ groupId: group._id });
            console.log('Cycles:', cycles.map(c => ({ id: c._id, number: c.cycleNumber, status: c.status })));

            const payments = await Payment.find({ groupId: group._id }).populate('memberId');
            console.log('Payments:', payments.map(p => ({
                id: p._id,
                member: p.memberId ? p.memberId.email : p.memberId,
                amount: p.amount,
                cycleId: p.cycleId
            })));
        }

        mongoose.disconnect();
    })
    .catch(err => {
        console.error(err);
        mongoose.disconnect();
    });
