const Penalties = {
    render: (penalties = []) => {
        const rows = penalties.map(p => `
            <tr>
                <td>${p.memberId.name}</td>
                <td>₹${p.amount}</td>
                <td>${p.reason}</td>
                <td><span class="badge badge-${p.status === 'PAID' ? 'success' : 'warning'}">${p.status}</span></td>
                <td>
                    ${p.status === 'PENDING' && app.user.role === 'ADMIN' ? `
                        <button class="btn btn-sm btn-secondary" onclick="app.waivePenalty('${p._id}')">Waive</button>
                    ` : ''}
                </td>
            </tr>
        `).join('');

        return `
            <div class="card mt-4">
                <h3>Penalties & Adjustments</h3>
                ${penalties.length > 0 ? `
                    <table class="w-full text-sm mt-2">
                        <thead>
                            <tr class="text-left text-gray-500">
                                <th>Member</th>
                                <th>Amount</th>
                                <th>Reason</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                ` : '<p class="text-gray mt-2">No active penalties.</p>'}
            </div>
        `;
    }
};
