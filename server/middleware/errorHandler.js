// Generic Express error-handling middleware
// Signature: (err, req, res, next)
module.exports = (err, req, res, next) => {
	// Default to 500 if statusCode not set
	const statusCode = err.statusCode || 500;
	const message = err.message || 'Internal Server Error';

	// In development, include stack trace
	const response = {
		success: false,
		error: message,
	};
	if (process.env.NODE_ENV === 'development') {
		response.stack = err.stack;
	}

	res.status(statusCode).json(response);
};
