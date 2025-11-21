const mongoose = require('mongoose');

const rulesSchema = new mongoose.Schema({
	grace_period_days: { type: Number, default: 0 },
	late_fee_per_day: { type: Number, default: 0 },
	max_cap: { type: Number, default: 0 }
}, { _id: false });

const groupSchema = new mongoose.Schema({
	// keep `name` as the canonical field but also include `groupName` for
	// backwards compatibility with an older unique index that exists in the DB
	// (some deployments have a `groupName` index). We populate `groupName` from
	// `name` on save so inserts won't violate that legacy unique constraint.
	name: { type: String, required: true },
	groupName: { type: String },
	organizer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
	currency: { type: String, required: true, default: 'INR' },
	monthly_contribution: { type: Number, required: true },
	num_members: { type: Number, required: true },
	duration_months: { type: Number },
	start_month: { type: String }, // YYYY-MM
	turn_order_policy: { type: String, enum: ['fixed', 'randomized', 'rule-based'], default: 'fixed' },
	turn_order: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
	rules: { type: rulesSchema, default: {} },
	status: { type: String, enum: ['pending', 'active', 'closed', 'cancelled'], default: 'pending' },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

groupSchema.pre('save', function (next) {
	if (!this.duration_months) this.duration_months = this.num_members;
	// populate legacy `groupName` to avoid unique index collisions on older DBs
	if (!this.groupName && this.name) this.groupName = this.name;
	next();
});

module.exports = mongoose.model('Group', groupSchema);

