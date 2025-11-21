exports.sendSMS = async (phone, message) => {
	console.log(`[SMS] to=${phone} msg=${message}`);
	return true;
};
