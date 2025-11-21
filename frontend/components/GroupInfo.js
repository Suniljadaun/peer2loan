const GroupInfo = {
    render: (group, isAdmin) => {
        return `
            <div class="card">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-2xl font-bold" style="margin: 0;">Group Rules & Configuration</h2>
                    <button class="btn btn-secondary" onclick="app.navigate('dashboard')">
                        ← Back to Group
                    </button>
                </div>
                
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="info-card p-4 bg-gray-50 rounded">
                        <div class="text-sm text-gray-500 mb-1">Contribution Amount</div>
                        <div class="text-2xl font-bold text-primary">₹${group.contributionAmount}</div>
                    </div>
                    
                    <div class="info-card p-4 bg-gray-50 rounded">
                        <div class="text-sm text-gray-500 mb-1">Cycle Duration</div>
                        <div class="text-2xl font-bold text-primary">${group.cycleDurationDays} days</div>
                    </div>
                    
                    <div class="info-card p-4 bg-gray-50 rounded">
                        <div class="text-sm text-gray-500 mb-1">Total Cycles</div>
                        <div class="text-2xl font-bold text-primary">${group.totalCycles}</div>
                    </div>
                    
                    <div class="info-card p-4 bg-gray-50 rounded">
                        <div class="text-sm text-gray-500 mb-1">Total Members</div>
                        <div class="text-2xl font-bold text-primary">${group.members?.length || 0}</div>
                    </div>
                </div>
                
                <h3 class="text-xl font-semibold mt-8 mb-4">Payment Rules</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Grace Period</div>
                        <div class="text-xl font-semibold">${group.rules?.gracePeriodDays || 5} days</div>
                        <div class="text-xs text-gray-600 mt-1">Time allowed after cycle end before penalties</div>
                    </div>
                    
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Penalty Type</div>
                        <div class="text-xl font-semibold">${group.rules?.penaltyType || 'FIXED'}</div>
                        <div class="text-xs text-gray-600 mt-1">How late payment fees are calculated</div>
                    </div>
                    
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Penalty Rate</div>
                        <div class="text-xl font-semibold text-danger">₹${group.rules?.penaltyRate || 0}</div>
                        <div class="text-xs text-gray-600 mt-1">Late payment fee amount</div>
                    </div>
                    
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Payment Window</div>
                        <div class="text-xl font-semibold">${group.rules?.paymentWindowDays || 5} days</div>
                        <div class="text-xs text-gray-600 mt-1">Time before cycle end to make payments</div>
                    </div>
                </div>
                
                <h3 class="text-xl font-semibold mt-8 mb-4">Payout Rules</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Payout Order</div>
                        <div class="text-xl font-semibold">${group.rules?.payoutOrder || 'FIXED'}</div>
                        <div class="text-xs text-gray-600 mt-1">How recipients are selected each cycle</div>
                    </div>
                    
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Quorum Required</div>
                        <div class="text-xl font-semibold">${group.rules?.quorum || 100}%</div>
                        <div class="text-xs text-gray-600 mt-1">Minimum payment threshold to release payout</div>
                    </div>
                    
                    <div class="info-card p-4 border border-gray-200 rounded">
                        <div class="text-sm text-gray-500 mb-1">Soft Lock</div>
                        <div class="text-xl font-semibold">${group.rules?.softLock ? 'Enabled' : 'Disabled'}</div>
                        <div class="text-xs text-gray-600 mt-1">Block payments if arrears exist</div>
                    </div>
                </div>
                
                <div class="mt-8 p-4 bg-blue-50 rounded border-l-4 border-blue-500">
                    <h4 class="font-semibold text-blue-900 mb-2">ℹ️ About These Rules</h4>
                    <p class="text-sm text-blue-800">
                        These rules were set when the group was created and govern how payments, penalties, and payouts work. 
                        ${isAdmin ? 'As an admin, you can view these rules but cannot modify them once the group has started.' : 'Contact your group admin if you have questions about these rules.'}
                    </p>
                </div>
            </div>
        `;
    }
};
