const _ = require('lodash');

class TurnEngine {
    /**
     * Generate payout schedule for a group
     * @param {Array} members - List of member IDs
     * @param {String} strategy - 'FIXED', 'RANDOM'
     * @returns {Array} - Ordered list of member IDs
     */
    static generateSchedule(members, strategy = 'FIXED') {
        if (strategy === 'RANDOM') {
            return _.shuffle(members);
        }
        if (strategy === 'RULE_BASED') {
            // Simple rule: Sort by join date (assuming IDs are somewhat time-ordered or we'd fetch member details)
            // For this MVP, we'll simulate a "credit score" sort by reversing the list as a placeholder
            // In a real app, we would fetch member profiles and sort by a score field
            return [...members].reverse();
        }
        // Default to FIXED (order of joining or provided list)
        return members;
    }

    /**
     * Reassign turn in case of default/removal
     * @param {Array} currentSchedule - Current ordered list
     * @param {String} removedMemberId - ID of member to remove
     * @returns {Array} - New schedule
     */
    static reassignTurn(currentSchedule, removedMemberId) {
        return currentSchedule.filter(id => id.toString() !== removedMemberId.toString());
    }
}

module.exports = TurnEngine;
