// empty
const Cycle = require('../models/Cycle');

exports.listCycles = async (req, res) => {
	try {
		const groupId = req.query.group_id || req.params.groupId;
		const q = groupId ? { group_id: groupId } : {};
		const cycles = await Cycle.find(q);
		return res.json(cycles);
	} catch (err) {
		return res.status(500).json({ message: err.message });
	}
};

