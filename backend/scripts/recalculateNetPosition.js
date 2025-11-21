const mongoose = require('mongoose');
const Member = require('../models/Member');
const Payment = require('../models/Payment');
const Payout = require('../models/Payout');
const Penalty = require('../models/Penalty');

const recalculateNetPosition = async () => {
    try {
        await mongoose.connect('mongodb://localhost:27017/peer2loan');
        console.log('Connected to MongoDB');

        const members = await Member.find();
        console.log(`Found ${members.length} members to recalculate`);

        for (const member of members) {
            // Calculate total contributions (verified payments only)
            const payments = await Payment.find({
                memberId: member._id,
                status: 'VERIFIED'
            });
            const totalContributed = payments.reduce((sum, p) => sum + p.amount, 0);

            // Calculate total payouts received (completed payouts only)
            const payouts = await Payout.find({
                recipientId: member._id,
                status: 'COMPLETED'
            });
            const totalPayoutsReceived = payouts.reduce((sum, p) => sum + p.amount, 0);

            // Calculate penalties
            const penalties = await Penalty.find({ memberId: member._id });
            const penaltiesTotal = penalties.reduce((sum, p) => sum + p.amount, 0);

            // New Formula: Net Position = Payouts - Contributions - Penalties
            const newNetPosition = totalPayoutsReceived - totalContributed - penaltiesTotal;

            console.log(`Member ${member.name}:`);
            console.log(`  Old Net Position: ₹${member.netPosition || 0}`);
            console.log(`  New Net Position: ₹${newNetPosition}`);
            console.log(`  (Contributed: ₹${totalContributed}, Received: ₹${totalPayoutsReceived}, Penalties: ₹${penaltiesTotal})`);

            member.netPosition = newNetPosition;
            member.totalContributed = totalContributed;
            member.penaltiesTotal = penaltiesTotal;
            await member.save();
        }

        console.log('\n✅ Migration completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
};

recalculateNetPosition();
