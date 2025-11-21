const mongoose = require('mongoose');

const connectDB = async () => {
	const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
	if (!mongoUri) {
		console.error('MONGO_URI not set in environment');
		return;
	}
	console.log('Connecting to MongoDB using URI:', mongoUri.startsWith('mongodb://') || mongoUri.startsWith('mongodb+srv://') ? mongoUri.split('@').pop() : mongoUri);
	try {
		await mongoose.connect(mongoUri, {
			useNewUrlParser: true,
			useUnifiedTopology: true,
		});
		console.log('MongoDB connected');
	} catch (error) {
		console.error('MongoDB connection error:', error.message);
		process.exit(1);
	}
};

module.exports = connectDB;
