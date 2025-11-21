const cron = require('node-cron');
const PenaltyCheckerService = require('../services/PenaltyCheckerService');

/**
 * Schedule automatic penalty checks
 * Runs daily at 2 AM to check for late payments and apply penalties
 */
function startPenaltyScheduler() {
    // Run every day at 2:00 AM
    cron.schedule('0 2 * * *', async () => {
        console.log('[Scheduler] Running daily penalty check at', new Date().toISOString());
        try {
            await PenaltyCheckerService.checkAndApplyPenalties();
        } catch (error) {
            console.error('[Scheduler] Error in penalty check:', error);
        }
    });

    console.log('[Scheduler] Penalty checker scheduled to run daily at 2:00 AM');

    // Also run immediately on startup (useful for testing)
    setTimeout(async () => {
        console.log('[Scheduler] Running initial penalty check on startup...');
        try {
            await PenaltyCheckerService.checkAndApplyPenalties();
        } catch (error) {
            console.error('[Scheduler] Error in startup penalty check:', error);
        }
    }, 5000); // Wait 5 seconds after server start
}

module.exports = { startPenaltyScheduler };
