// Waive a penalty (admin only)
app.waivePenalty = async (penaltyId) => {
    if (!confirm('Are you sure you want to waive this penalty?')) return;

    try {
        const res = await app.fetchWithAuth(`${API_URL}/penalties/${penaltyId}/waive`, {
            method: 'POST'
        });
        const data = await res.json();
        if (res.ok) {
            alert('Penalty waived successfully');
            app.loadDashboardData();
        } else {
            alert(data.error || 'Failed to waive penalty');
        }
    } catch (err) {
        console.error(err);
        alert('Error waiving penalty');
    }
};
