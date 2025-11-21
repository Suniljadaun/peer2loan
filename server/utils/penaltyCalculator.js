exports.calculatePenalty = (amount, daysLate, rules={}) => {
	const rate = rules.late_fee_per_day || 0;
	return rate * daysLate;
};

