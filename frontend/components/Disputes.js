const Disputes = {
    render: (disputes, isAdmin) => {
        return `
            <div class="card">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-2xl font-bold" style="margin: 0;">Disputes & Issues</h2>
                    <button class="btn btn-secondary" onclick="app.navigate('dashboard')">
                        ← Back to Group
                    </button>
                </div>
                
                ${disputes.length === 0 ? `
                    <div class="text-center p-8 bg-gray-50 rounded">
                        <p class="text-gray-600 text-lg">No disputes raised.</p>
                        <p class="text-gray-500 text-sm mt-2">This is a good sign! Your group is running smoothly.</p>
                    </div>
                ` : `
                    <div class="overflow-x-auto">
                        <table class="min-w-full" style="border: 1px solid var(--theme-border);">
                            <thead style="background: var(--theme-bg-tertiary);">
                                <tr>
                                    ${isAdmin ? '<th style="padding: 0.75rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Raised By</th>' : ''}
                                    <th style="padding: 0.75rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Description</th>
                                    <th style="padding: 0.75rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Status</th>
                                    <th style="padding: 0.75rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Date Raised</th>
                                    ${isAdmin ? '<th style="padding: 0.75rem 1rem; text-align: center; font-size: 0.75rem; font-weight: 500; color: var(--theme-text-secondary); text-transform: uppercase;">Action</th>' : ''}
                                </tr>
                            </thead>
                            <tbody>
                                ${disputes.map(d => {
            let statusBadge = '<span class="badge badge-warning">Pending</span>';
            if (d.status === 'RESOLVED') statusBadge = '<span class="badge badge-success">Resolved</span>';
            if (d.status === 'UNDER_REVIEW') statusBadge = '<span class="badge badge-info">Under Review</span>';

            return `
                                        <tr style="border-top: 1px solid var(--theme-border);">
                                            ${isAdmin ? `<td style="padding: 0.75rem 1rem; font-size: 0.875rem; color: var(--theme-text);"><strong>${d.memberId?.name || 'Unknown'}</strong></td>` : ''}
                                            <td style="padding: 0.75rem 1rem; font-size: 0.875rem; color: var(--theme-text);">
                                                <div style="max-width: 400px;">
                                                    ${d.reason}
                                                    ${d.resolution ? `
                                                        <div class="mt-2 p-2 bg-blue-50 rounded text-sm">
                                                            <strong>Resolution:</strong> ${d.resolution}
                                                        </div>
                                                    ` : ''}
                                                </div>
                                            </td>
                                            <td style="padding: 0.75rem 1rem; text-align: center;">${statusBadge}</td>
                                            <td style="padding: 0.75rem 1rem; text-align: center; font-size: 0.75rem; color: var(--theme-text-secondary);">${new Date(d.createdAt).toLocaleDateString()}</td>
                                            ${isAdmin ? `
                                                <td style="padding: 0.75rem 1rem; text-align: center;">
                                                    ${d.status === 'PENDING' ?
                        `<button class="btn btn-xs btn-primary" onclick="app.resolveDispute('${d._id}')">Resolve</button>`
                        : '-'}
                                                </td>
                                            ` : ''}
                                        </tr>
                                    `;
        }).join('')}
                            </tbody>
                        </table>
                    </div>
                `}
            </div>
        `;
    }
};
