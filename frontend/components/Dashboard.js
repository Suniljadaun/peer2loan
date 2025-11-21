const Dashboard = {
    render: (group, cycles, myPayments = [], allPayments = [], penalties = []) => {
        if (!group) {
            return `
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div class="md:col-span-2">
                        ${Skeleton.card()}
                    </div>
                    <div>
                        ${Skeleton.rect('100%', '300px', 'rounded-lg')}
                    </div>
                </div>
            `;
        }

        const user = app.user;
        const sortedCycles = [...cycles].sort((a, b) => a.cycleNumber - b.cycleNumber);
        const activeCycle = sortedCycles.find(c => c.status === 'ACTIVE');
        const upcomingCycles = sortedCycles.filter(c => c.status === 'UPCOMING' || c.status === 'READY_FOR_PAYOUT');
        const completedCycles = sortedCycles.filter(c => c.status === 'COMPLETED');

        const hasPaidCurrentCycle = activeCycle && myPayments.some(p => p.cycleId === activeCycle._id);

        console.log('Dashboard Debug:', {
            groupStatus: group.status,
            activeCycle,
            myPayments,
            hasPaidCurrentCycle,
            userId: user._id
        });

        // Calculate Streak
        let streak = 0;
        for (let i = 0; i < sortedCycles.length; i++) {
            const c = sortedCycles[i];
            if (c.status === 'UPCOMING') break;

            const payment = myPayments.find(p => p.cycleId === c._id && p.status === 'VERIFIED');
            if (payment) {
                // Check if on time (paidAt <= endDate)
                if (new Date(payment.paidAt) <= new Date(c.endDate)) {
                    streak++;
                } else {
                    streak = 0; // Reset if late
                }
            } else if (new Date() > new Date(c.endDate) && c.status !== 'ACTIVE') {
                // Only reset if missed and cycle is over (not active)
                // Actually logic in original was:
                // else if (new Date() > new Date(c.endDate)) { streak = 0; }
                // But if it's active and not paid yet, and not overdue?
                // Original logic:
                /*
                if (payment) { ... } 
                else if (new Date() > new Date(c.endDate)) {
                   streak = 0;
                }
                */
                // If active cycle is ongoing and not paid, we don't reset streak yet unless overdue?
                // The original logic resets if current date > end date.
                if (new Date() > new Date(c.endDate)) {
                    streak = 0;
                }
            }
        }

        const isAdmin = (group.adminId === user._id || (group.adminId && group.adminId._id === user._id));
        const isAuditor = user.role === 'AUDITOR';

        // Helper to safely get member name
        const getMemberName = (idOrObj) => {
            if (!idOrObj) return 'Unknown';
            if (idOrObj.name) return idOrObj.name; // It's already an object with name
            const member = group.members.find(m => m._id === idOrObj || m === idOrObj);
            return member ? member.name : 'Unknown';
        };

        // Progress Bar Logic
        let progressHtml = '';
        if (activeCycle) {
            const percentage = Math.min(100, Math.round((activeCycle.collectedAmount / activeCycle.expectedPotAmount) * 100));
            progressHtml = `
                <div class="mb-6">
                    <div class="flex justify-between mb-1">
                        <span class="text-sm font-medium text-blue-700">Pot Progress (Cycle ${activeCycle.cycleNumber})</span>
                        <span class="text-sm font-medium text-blue-700">${percentage}%</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2.5">
                        <div class="bg-blue-600 h-2.5 rounded-full" style="width: ${percentage}%"></div>
                    </div>
                    <div class="flex justify-between text-xs text-gray-500 mt-1">
                        <span>Collected: ₹${activeCycle.collectedAmount}</span>
                        <span>Target: ₹${activeCycle.expectedPotAmount}</span>
                    </div>
                </div>
            `;
        }

        // Member Status Table Logic (Paid/Pending)
        let memberStatusHtml = '';
        if (activeCycle) {
            memberStatusHtml = `
                <div class="mt-4">
                    <h4 style="font-size: 0.875rem; font-weight: bold; margin-bottom: 0.5rem;">Member Status (Cycle ${activeCycle.cycleNumber})</h4>
                    <div class="overflow-x-auto">
                        <table class="min-w-full card" style="border: 1px solid var(--theme-border); margin: 0;">
                            <thead style="background: var(--theme-bg-tertiary);">
                                <tr>
                                    <th style="padding: 0.5rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Member</th>
                                    <th style="padding: 0.5rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Status</th>
                                    <th style="padding: 0.5rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Paid At</th>
                                </tr>
                            </thead>
                            <tbody style="border-top: 1px solid var(--theme-border);">
                                ${group.members.map(member => {
                const payment = allPayments.find(p => (p.memberId._id === member._id || p.memberId === member._id) && p.cycleId === activeCycle._id);
                let statusBadge = '<span class="badge badge-warning">Pending</span>';
                let paidAt = '-';

                if (payment) {
                    if (payment.status === 'VERIFIED') statusBadge = '<span class="badge badge-success">Paid</span>';
                    else if (payment.status === 'PENDING') statusBadge = '<span class="badge badge-info">In Review</span>';
                    paidAt = new Date(payment.paidAt).toLocaleDateString();
                } else {
                    // Check for overdue
                    if (new Date() > new Date(activeCycle.endDate)) {
                        statusBadge = '<span class="badge badge-danger">Overdue</span>';
                    }
                }

                return `
                                        <tr style="border-top: 1px solid var(--theme-border);">
                                            <td style="padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--theme-text);">${member.name}</td>
                                            <td style="padding: 0.5rem 1rem; font-size: 0.875rem;">
                                                ${statusBadge}
                                                ${payment && payment.proofUrl ? `<a href="${payment.proofUrl.startsWith('http') ? payment.proofUrl : '/' + payment.proofUrl}" target="_blank" style="font-size: 0.75rem; color: hsl(var(--color-gold)); margin-left: 0.5rem; text-decoration: underline;">View Proof</a>` : ''}
                                                ${isAdmin && payment && payment.status === 'PENDING' ?
                        `<button class="btn btn-xs btn-success ml-2" onclick="app.verifyPayment('${payment._id}')">Verify</button>`
                        : ''}
                                            </td>
                                            <td style="padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--theme-text-secondary);">${paidAt}</td>
                                        </tr>
                                    `;
            }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        // Cycles List Logic
        const cyclesHtml = [activeCycle, ...upcomingCycles].filter(Boolean).map(cycle => {
            const isPayoutReady = cycle.status === 'READY_FOR_PAYOUT';
            return `
            <li class="border-b py-3 last:border-b-0">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="font-medium">Cycle ${cycle.cycleNumber}</span>
                        <span class="text-sm text-gray-500 ml-2">
                            ${new Date(cycle.startDate).toLocaleDateString()} - ${new Date(cycle.endDate).toLocaleDateString()}
                        </span>
                        <div class="text-xs text-gray-400 mt-1">
                            Recipient: ${getMemberName(cycle.payoutRecipient)}
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="badge badge-${cycle.status === 'ACTIVE' ? 'success' : (cycle.status === 'READY_FOR_PAYOUT' ? 'warning' : 'secondary')}">
                            ${cycle.status.replace(/_/g, ' ')}
                        </span>
                        ${isAdmin && isPayoutReady && !isAuditor ?
                    `<button class="btn btn-sm btn-primary" onclick="app.openPayoutModal('${cycle._id}', '${cycle.payoutRecipient._id || cycle.payoutRecipient}')">Execute Payout</button>`
                    : ''}
                        ${isAdmin && !isPayoutReady && cycle.status === 'ACTIVE' && !isAuditor ?
                    `<span class="text-xs text-gray-500" title="Payout available when pot is full (all members verified)">Pot Filling...</span>`
                    : ''}
                    </div>
                </div>
                ${cycle.status === 'ACTIVE' ? memberStatusHtml : ''}
            </li>
        `}).join('');

        const completedCyclesHtml = completedCycles.map(cycle => `
            <li class="border-b py-3 last:border-b-0 opacity-75">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="font-medium">Cycle ${cycle.cycleNumber}</span>
                        <span class="text-sm text-gray-500 ml-2">
                            ${new Date(cycle.startDate).toLocaleDateString()} - ${new Date(cycle.endDate).toLocaleDateString()}
                        </span>
                    </div>
                    <span class="badge badge-secondary">COMPLETED</span>
                </div>
            </li>
        `).join('');


        return `
            ${user.groups && user.groups.length > 1 ? `
                <div class="card mb-6">
                    <div class="flex items-center justify-between">
                        <h3 style="margin: 0;">My Groups</h3>
                        <select onchange="app.switchGroup(this.value)" class="form-control" style="max-width: 300px;">
                            ${user.groups.map(g => {
            const gId = g._id || g;
            // Try to get name from the object, or use groupId if it's just an ID
            let gName = 'Loading...';
            if (g.name) {
                gName = g.name;
            } else if (gId === group._id) {
                gName = group.name; // Current group name is available
            } else {
                gName = `Group ${gId.substring(0, 6)}...`; // Show partial ID as fallback
            }
            const isSelected = gId === group._id ? 'selected' : '';
            return `<option value="${gId}" ${isSelected}>${gName}</option>`;
        }).join('')}
                        </select>
                    </div>
                </div>
            ` : ''}
            
            ${user.status === 'INVITED' ? `
                <div class="card mb-6 border-l-4 border-warning" style="background: #fff3cd;">
                    <div class="flex items-center gap-4">
                        <div class="text-4xl">⚠️</div>
                        <div style="flex: 1;">
                            <h3 class="font-bold text-warning-dark" style="margin: 0 0 0.5rem 0;">Membership Pending Confirmation</h3>
                            <p class="text-sm" style="margin: 0;">You've been invited to this group. Please confirm your participation to become an active member.</p>
                        </div>
                        <button class="btn btn-warning" onclick="app.confirmMembership('${group._id}')">
                            Confirm Membership
                        </button>
                    </div>
                </div>
            ` : ''}
            
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <!-- Group Info Card -->
                <div class="card md:col-span-2">
                    <div class="flex justify-between items-start mb-4">
                        <div>
                            <h2 class="text-2xl font-bold text-gray-800">${group.name}</h2>
                            <p class="text-gray-600">${group.description || 'No description'}</p>
                        </div>
                        <div class="text-right">
                            <div class="text-sm text-gray-500">Contribution</div>
                            <div class="text-xl font-bold text-primary">₹${group.contributionAmount}</div>
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <div class="bg-gray-50 p-3 rounded">
                            <div class="text-xs text-gray-500 uppercase">Total Pot</div>
                            <div class="font-bold">₹${group.contributionAmount * group.members.length}</div>
                        </div>
                        <div class="bg-gray-50 p-3 rounded">
                            <div class="text-xs text-gray-500 uppercase">Cycle Duration</div>
                            <div class="font-bold">${group.cycleDurationDays} Days</div>
                        </div>
                    </div>

                    ${progressHtml}

                    ${activeCycle && !isAuditor ? `
                        <div class="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
                            <h3 class="font-bold text-blue-800 mb-2">Active Cycle Actions</h3>
                            <div class="flex gap-3">
                                <button class="btn btn-primary w-full" onclick="app.openPaymentModal('${activeCycle._id}', ${group.contributionAmount})">
                                    Make Payment
                                </button>
                                <button class="btn btn-outline-primary w-full" onclick="document.getElementById('proof-upload').click()">
                                    Upload Proof
                                </button>
                                <input type="file" id="proof-upload" class="hidden" onchange="app.handleProofUpload(this)">
                            </div>
                        </div>
                    ` : ''}

                    ${group.status === 'PLANNING' ? `
                        <div class="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-100 text-center">
                            <h3 class="font-bold text-yellow-800 mb-2">Group is in Planning Phase</h3>
                            <p class="text-sm text-yellow-700 mb-3">
                                ${isAdmin ? 'Add members and click "Start Group" to begin the first cycle.' : 'Waiting for the admin to start the group. Payments will be enabled once the first cycle begins.'}
                            </p>
                            ${isAdmin ? `<button class="btn btn-primary" onclick="app.startGroup('${group._id}')">Start Group Now</button>` : ''}
                        </div>
                    ` : ''}
                </div>

                <!-- Stats Card -->
                <div class="card">
                    <h3 class="font-bold text-gray-700 mb-4">My Status</h3>
                    <div class="space-y-4">
                        <div class="flex justify-between items-center p-3 bg-green-50 rounded text-green-700">
                            <span>Net Position</span>
                            <span class="font-bold">₹${user.netPosition || 0}</span>
                        </div>
                        <div class="flex justify-between items-center p-3 bg-purple-50 rounded text-purple-700">
                            <span>Payouts Received</span>
                            <span class="font-bold">${user.payoutsReceived ? user.payoutsReceived.length : 0}</span>
                        </div>
                        
                        <!-- Streak Stat -->
                        <div class="flex justify-between items-center p-3 bg-orange-50 rounded text-orange-700">
                            <span>On-Time Streak</span>
                            <span class="font-bold">🔥 ${streak}</span>
                        </div>

                        <!-- Countdown Timer -->
                        ${activeCycle ? `
                            <div class="p-3 bg-red-50 rounded text-red-700 text-center">
                                <div class="text-xs uppercase mb-1">Payment Deadline</div>
                                <div id="countdown-timer" class="font-mono font-bold text-xl" data-deadline="${activeCycle.endDate}">
                                    --:--:--
                                </div>
                                <div class="text-xs text-red-600 mt-2" style="line-height: 1.4;">
                                    Grace Period: ${group.rules?.gracePeriodDays || 3} days<br>
                                    <span class="text-xs opacity-75">Penalties apply after ${new Date(new Date(activeCycle.endDate).getTime() + (group.rules?.gracePeriodDays || 3) * 24 * 60 * 60 * 1000).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>

            ${group.status === 'CLOSED' ? `
                <div class="bg-gray-800 text-white p-6 rounded-lg shadow-lg mb-6 text-center">
                    <h2 class="text-3xl font-bold mb-2">🏁 Group Closed</h2>
                    <p class="mb-4">This group has completed all cycles and is now closed. No further actions are permitted.</p>
                    <div class="flex justify-center gap-4">
                        <button class="btn btn-light text-gray-800" onclick="app.downloadAuditPack('${group._id}')">📦 Download Audit Pack</button>
                        <button class="btn btn-outline-light" onclick="app.navigate('ledger', {groupId: '${group._id}'})">View Final Ledger</button>
                    </div>
                </div>
            ` : ''}

            <!-- Quick Actions Bar - Main actions only -->
            <div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 2rem;">
                <button class="btn btn-secondary" onclick="app.navigate('manage-members', {groupId: '${group._id}'})" style="flex: 1; min-width: 180px;">
                    <span style="font-size: 1.2rem; margin-right: 0.5rem;">👥</span> ${isAdmin ? 'Manage Members' : 'Group Members'}
                </button>
                ${isAdmin && group.status === 'PLANNING' && !isAuditor ?
                `<button class="btn btn-primary" onclick="app.startGroup('${group._id}')" style="flex: 1; min-width: 180px;">
                        <span style="font-size: 1.2rem; margin-right: 0.5rem;">🚀</span> Start Group
                    </button>` : ''}
                ${!isAuditor ? `<button class="btn btn-warning" onclick="app.openDisputeModal()" style="flex: 1; min-width: 180px;">
                    <span style="font-size: 1.2rem; margin-right: 0.5rem;">⚠️</span> Raise Dispute
                </button>` : ''}
            </div>

            <!-- Tools Grid - Organized by category -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem;">
                ${!isAuditor ? `
                    <button class="btn btn-outline-warning" onclick="app.navigate('disputes', {groupId: '${group._id}'})" style="width: 100%;">
                        <span style="font-size: 1.1rem; margin-right: 0.5rem;">👁️</span> View Disputes
                    </button>
                ` : ''}
                <button class="btn btn-outline-secondary" onclick="app.navigate('group-info', {groupId: '${group._id}'})" style="width: 100%;">
                    <span style="font-size: 1.1rem; margin-right: 0.5rem;">📋</span> Group Rules
                </button>
                <button class="btn btn-outline-primary" onclick="app.navigate('ledger', {groupId: '${group._id}'})" style="width: 100%;">
                    <span style="font-size: 1.1rem; margin-right: 0.5rem;">📒</span> View Ledger
                </button>
                ${isAdmin && !isAuditor ? `
                    <button class="btn btn-outline-secondary" onclick="app.loadAuditLogs('${group._id}')" style="width: 100%;">
                        <span style="font-size: 1.1rem; margin-right: 0.5rem;">📜</span> Audit Logs
                    </button>
                ` : ''}
            </div>

            <!-- Admin Tools Section - Only for admins -->
            ${isAdmin && !isAuditor ? `
                <div class="admin-tools-section">
                    <h4 style="margin: 0 0 1rem 0; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1px; color: #764ba2; font-weight: 600;">
                        <span style="font-size: 1.1rem; margin-right: 0.5rem;">⚙️</span> Admin Tools
                    </h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem;">
                        <button class="btn btn-outline-success" onclick="app.exportGroupData('${group._id}', 'payments')" style="width: 100%; font-size: 0.875rem;">
                            <span style="margin-right: 0.4rem;">📊</span> Payments CSV
                        </button>
                        <button class="btn btn-outline-success" onclick="app.exportGroupData('${group._id}', 'members')" style="width: 100%; font-size: 0.875rem;">
                            <span style="margin-right: 0.4rem;">📊</span> Members CSV
                        </button>
                        <button class="btn btn-outline-success" onclick="app.exportGroupData('${group._id}', 'cycles')" style="width: 100%; font-size: 0.875rem;">
                            <span style="margin-right: 0.4rem;">📊</span> Cycles CSV
                        </button>
                        <button class="btn btn-outline-warning" onclick="app.checkPenalties('${group._id}')" title="Check and apply late payment penalties" style="width: 100%; font-size: 0.875rem;">
                            <span style="margin-right: 0.4rem;">⚠️</span> Check Penalties
                        </button>
                    </div>
                </div>
            ` : ''}

            <!-- Cycles Section -->
            <div class="card">
                <h3 style="margin: 0 0 1.5rem 0; font-size: 1.5rem; font-weight: 700;">Cycle Schedule</h3>
                <ul class="cycle-list">
                    ${cyclesHtml}
                </ul>
                
                ${completedCycles.length > 0 ? `
                    <h4 class="text-gray-500 font-medium mt-6 mb-3">Completed Cycles</h4>
                    <ul class="cycle-list opacity-75">
                        ${completedCyclesHtml}
                    </ul>
                ` : ''}
            </div>

            ${penalties && penalties.length > 0 ? `
                <div class="card mt-6">
                    <div class="flex justify-between items-center mb-4">
                        <h3>Penalties & Fees</h3>
                        ${isAdmin ? `<span class="badge badge-warning">${penalties.filter(p => p.status === 'PENDING').length} Pending</span>` : ''}
                    </div>
                    <div class="overflow-x-auto">
                        <table class="min-w-full" style="border: 1px solid var(--theme-border);">
                            <thead style="background: var(--theme-bg-tertiary);">
                                <tr>
                                    <th style="padding: 0.5rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Member</th>
                                    <th style="padding: 0.5rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Reason</th>
                                    <th style="padding: 0.5rem 1rem; text-align: right; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Amount</th>
                                    <th style="padding: 0.5rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Status</th>
                                    <th style="padding: 0.5rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Date</th>
                                    ${isAdmin ? `<th style="padding: 0.5rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Action</th>` : ''}
                                </tr>
                            </thead>
                            <tbody>
                                ${penalties.filter(p => isAdmin || (p.memberId._id === user._id || p.memberId === user._id)).map(penalty => {
                    const memberName = penalty.memberId.name || 'Unknown';
                    let statusBadge = '<span class="badge badge-warning">Pending</span>';
                    if (penalty.status === 'PAID') statusBadge = '<span class="badge badge-success">Paid</span>';
                    if (penalty.status === 'WAIVED') statusBadge = '<span class="badge badge-secondary">Waived</span>';

                    return `
                                        <tr style="border-top: 1px solid var(--theme-border);">
                                            <td style="padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--theme-text);">${memberName}</td>
                                            <td style="padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--theme-text-secondary);">${penalty.reason.replace(/_/g, ' ')}</td>
                                            <td style="padding: 0.5rem 1rem; text-align: right; font-size: 0.875rem; font-weight: 600; color: var(--theme-danger);">₹${penalty.amount}</td>
                                            <td style="padding: 0.5rem 1rem; text-align: center;">${statusBadge}</td>
                                            <td style="padding: 0.5rem 1rem; text-align: center; font-size: 0.75rem; color: var(--theme-text-secondary);">${new Date(penalty.createdAt).toLocaleDateString()}</td>
                                            ${isAdmin ? `
                                                <td style="padding: 0.5rem 1rem; text-align: center;">
                                                    ${penalty.status === 'PENDING' ?
                                `<button class="btn btn-xs btn-secondary" onclick="app.waivePenalty('${penalty._id}')">Waive</button>`
                                : '-'}
                                                </td>
                                            ` : ''}
                                        </tr>
                                    `;
                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            ` : ''}
        `;
    }
};
