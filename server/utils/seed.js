const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');
const Group = require('../models/Group');
const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const bcrypt = require('bcryptjs');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') }); // Load root .env

const connectDB = require('../config/db');
connectDB();

const seedData = async () => {
    try {
        console.log('Clearing existing data...');
        await User.deleteMany();
        await Group.deleteMany();
        await Cycle.deleteMany();
        await Payment.deleteMany();

        console.log('Seeding users...');
        const salt = await bcrypt.genSalt(10);
        const adminPassword = await bcrypt.hash('password123', salt);
        const memberPassword = await bcrypt.hash('member123', salt);

        const adminUser = await User.create({
            name: 'Admin User',
            email: 'admin@example.com',
            passwordHash: adminPassword,
            phone: '1234567890',
            roles: ['admin'],
        });

        const users = await User.insertMany([
            { name: 'Asha Sharma', email: 'asha@example.com', passwordHash: memberPassword, phone: '9876543210', roles: ['member'] },
            { name: 'Ravi Kumar', email: 'ravi@example.com', passwordHash: memberPassword, phone: '8765432109', roles: ['member'] },
            { name: 'Meena Devi', email: 'meena@example.com', passwordHash: memberPassword, phone: '7654321098', roles: ['member'] },
            { name: 'Kiran Singh', email: 'kiran@example.com', passwordHash: memberPassword, phone: '6543210987', roles: ['member'] },
        ]);

        const [asha, ravi, meena, kiran] = users;

        console.log('Seeding groups...');
        const smartSavers2025 = await Group.create({
            name: 'SmartSavers2025',
            currency: 'INR',
            monthly_contribution: 10000,
            num_members: 4,
            start_month: '2025-11', // YYYY-MM
            duration_months: 4,
            payment_window: { startDay: 1, endDay: 7 },
            rules: { grace_period_days: 0, late_fee_per_day: 100 },
            turn_order_policy: 'randomized',
            organizer_id: adminUser._id,
            status: 'active',
            turn_order: [ravi._id, asha._id, kiran._id, meena._id] // Example random order
        });

        console.log('Seeding cycles and payments for SmartSavers2025...');
        // Cycle 1 (November 2025)
        const cycle1 = await Cycle.create({
            group_id: smartSavers2025._id,
            month: '2025-11',
            status: 'completed',
            payout_recipient: smartSavers2025.turn_order[0], // Ravi
            pot_total: 40000,
            start_date: new Date('2025-11-01'),
            end_date: new Date('2025-11-07'),
            completed_at: new Date('2025-11-10')
        });
        await Payment.insertMany([
            { cycle_id: cycle1._id, member_id: asha._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-11-03'), proof_url: 'url1', status: 'paid' },
            { cycle_id: cycle1._id, member_id: ravi._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-11-02'), proof_url: 'url2', status: 'paid' },
            { cycle_id: cycle1._id, member_id: meena._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-11-05'), proof_url: 'url3', status: 'paid' },
            { cycle_id: cycle1._id, member_id: kiran._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-11-04'), proof_url: 'url4', status: 'paid' },
        ]);

        // Cycle 2 (December 2025) - Example with late payment
        const cycle2 = await Cycle.create({
            group_id: smartSavers2025._id,
            month: '2025-12',
            status: 'completed',
            payout_recipient: smartSavers2025.turn_order[1], // Asha
            pot_total: 40000,
            start_date: new Date('2025-12-01'),
            end_date: new Date('2025-12-07'),
            completed_at: new Date('2025-12-10')
        });
        await Payment.insertMany([
            { cycle_id: cycle2._id, member_id: asha._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-12-03'), proof_url: 'url5', status: 'paid' },
            { cycle_id: cycle2._id, member_id: ravi._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-12-02'), proof_url: 'url6', status: 'paid' },
            { cycle_id: cycle2._id, member_id: meena._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-12-09'), proof_url: 'url7', status: 'paid', late_fee: 100 }, // Late
            { cycle_id: cycle2._id, member_id: kiran._id, group_id: smartSavers2025._id, amount: 10000, payment_date: new Date('2025-12-04'), proof_url: 'url8', status: 'paid' },
        ]);


        console.log('Database seeded successfully!');
        process.exit();
    } catch (error) {
        console.error(`Error seeding data: ${error.message}`);
        process.exit(1);
    }
};

seedData();