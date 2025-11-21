const Payouts = {
    render: (cycle) => {
        if (!cycle) return '';

        const isReady = cycle.collectedAmount >= cycle.expectedPotAmount;

        return `
            <div class="card">
                <h3>Payout Management</h3>
                <div class="mt-4">
                    <p><strong>Recipient:</strong> ${cycle.payoutRecipient ? cycle.payoutRecipient.name : 'Not Assigned'}</p>
                    <p><strong>Pot Status:</strong> ₹${cycle.collectedAmount} / ₹${cycle.expectedPotAmount}</p>
                    
                    ${isReady && cycle.status !== 'COMPLETED' ? `
                        <div class="mt-4 p-4 bg-green-100 text-green-800 rounded">
                            Pot is ready for payout!
                            <button class="btn btn-primary mt-2" onclick="app.executePayout('${cycle._id}')">Execute Payout</button>
                        </div>
                    ` : ''}
                    
                    ${!isReady ? `
                        <div class="mt-4 p-4 bg-yellow-100 text-yellow-800 rounded">
                            Waiting for all contributions.
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }
};
