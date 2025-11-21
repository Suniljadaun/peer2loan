const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/peer2loan';

console.log('Connecting to database:', dbUri);

mongoose.connect(dbUri)
    .then(async () => {
        console.log('Connected to MongoDB.');
        console.log('Dropping database...');
        await mongoose.connection.db.dropDatabase();
        console.log('Database dropped successfully.');
        console.log('Closing connection...');
        await mongoose.connection.close();
        console.log('Done. You can now restart the server to start fresh.');
        process.exit(0);
    })
    .catch(err => {
        console.error('Error resetting database:', err);
        process.exit(1);
    });
