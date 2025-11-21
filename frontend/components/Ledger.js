const Ledger = {
    render: (data) => {
        if (!data) return '<p>Loading ledger...</p>';
        const { ledger, timeline } = data;

        const ledgerRows = ledger.map(cycle => `
            <tr>
                <td>Cycle ${cycle.cycleNumber}</td>
                <td>${new Date(cycle.startDate).toLocaleDateString()} - ${new Date(cycle.endDate).toLocaleDateString()}</td>
                <td>₹${cycle.expectedPot}</td>
                <td>₹${cycle.collectedAmount}</td>
                <td>₹${cycle.payoutAmount}</td>
                <td><span class="badge badge-${cycle.variance === 0 ? 'success' : 'danger'}">${cycle.variance}</span></td>
                <td><span class="badge status-${cycle.status.toLowerCase()}">${cycle.status}</span></td>
            </tr>
        `).join('');

        const timelineRows = timeline.map(t => `
            <tr>
                <td>${new Date(t.date).toLocaleDateString()}</td>
                <td>${t.type}</td>
                <td>${t.description}</td>
                <td class="${t.balanceEffect > 0 ? 'text-success' : 'text-danger'}">
                    ${t.balanceEffect > 0 ? '+' : '-'}₹${t.amount}
                </td>
            </tr>
        `).join('');

        return `
            <div class="container mx-auto px-4 py-8">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-2xl font-bold">Group Ledger</h2>
                    <button class="btn btn-secondary" onclick="app.navigate('dashboard')">← Back to Group</button>
                </div>
                
                <!-- Group Summary -->
                <div class="card mb-4">
                    <h3>Cycle Ledger (Month-wise Pots)</h3>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm mt-2">
                            <thead>
                                <tr class="text-left text-gray-500">
                                    <th>Cycle</th>
                                    <th>Dates</th>
                                    <th>Expected Pot</th>
                                    <th>Collected</th>
                                    <th>Paid Out</th>
                                    <th>Variance</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>${ledgerRows}</tbody>
                        </table>
                    </div>
                </div>

                <div class="card">
                    <h3>Cashflow Timeline</h3>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm mt-2">
                            <thead>
                                <tr class="text-left text-gray-500">
                                    <th>Date</th>
                                    <th>Type</th>
                                    <th>Description</th>
                                    <th>Amount</th>
                                </tr>
                            </thead>
                            <tbody>${timelineRows}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }
};
