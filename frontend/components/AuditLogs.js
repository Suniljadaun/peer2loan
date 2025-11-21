const AuditLogs = {
    render: (logs) => {
        const logsHtml = logs.map(log => `
            <tr style="border-bottom: 1px solid var(--theme-border); transition: background 0.2s;">
                <td style="padding: 0.75rem; font-size: 0.875rem; color: var(--theme-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${new Date(log.timestamp).toLocaleString()}</td>
                <td style="padding: 0.75rem; font-size: 0.875rem; font-weight: 500; color: var(--theme-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${log.action}</td>
                <td style="padding: 0.75rem; font-size: 0.875rem; color: var(--theme-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${log.actorId ? log.actorId.name : 'System'}</td>
                <td style="padding: 0.75rem; font-size: 0.875rem; color: var(--theme-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${log.targetModel}</td>
                <td style="padding: 0.75rem; font-size: 0.875rem; color: var(--theme-text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${log.details ? JSON.stringify(log.details).substring(0, 100) : '-'}
                </td>
            </tr>
        `).join('');

        return `
            <div class="container mx-auto px-4 py-8">
                <div class="flex justify-between items-center mb-6">
                    <h2 style="font-size: 1.5rem; font-weight: bold; color: var(--theme-text);">Audit Logs</h2>
                    <button class="btn btn-secondary" onclick="app.navigate('dashboard')">← Back to Group</button>
                </div>
                <div class="card" style="overflow-x: auto;">
                    <table style="width: 100%; text-align: left; border-collapse: collapse; table-layout: fixed;">
                        <colgroup>
                            <col style="width: 180px;">
                            <col style="width: 200px;">
                            <col style="width: 120px;">
                            <col style="width: 120px;">
                            <col style="width: 300px;">
                        </colgroup>
                        <thead style="background: var(--theme-bg-tertiary);">
                            <tr>
                                <th style="padding: 0.75rem; font-size: 0.75rem; font-weight: bold; color: var(--theme-text-secondary); text-transform: uppercase;">Timestamp</th>
                                <th style="padding: 0.75rem; font-size: 0.75rem; font-weight: bold; color: var(--theme-text-secondary); text-transform: uppercase;">Action</th>
                                <th style="padding: 0.75rem; font-size: 0.75rem; font-weight: bold; color: var(--theme-text-secondary); text-transform: uppercase;">Actor</th>
                                <th style="padding: 0.75rem; font-size: 0.75rem; font-weight: bold; color: var(--theme-text-secondary); text-transform: uppercase;">Target</th>
                                <th style="padding: 0.75rem; font-size: 0.75rem; font-weight: bold; color: var(--theme-text-secondary); text-transform: uppercase;">Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${logs.length > 0 ? logsHtml : '<tr><td colspan="5" style="padding: 1rem; text-align: center; color: var(--theme-text-secondary);">No logs found.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }
};
