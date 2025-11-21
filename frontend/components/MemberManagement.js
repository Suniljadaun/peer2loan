const MemberManagement = {
    render: (group, isAdmin) => {
        if (!group) return '';

        const membersList = group.members.map(m => `
            <div class="member-item">
                <div class="flex items-center justify-between w-100">
                    <div>
                        <strong>${m.name}</strong>
                        <div class="text-gray text-sm">${m.email}</div>
                    </div>
                    <div class="flex items-center gap-sm">
                        ${m._id === group.adminId ? '<span class="badge badge-admin">Admin</span>' : ''}
                        ${isAdmin && m._id !== group.adminId && group.status === 'PLANNING' ? `
                            <button class="btn btn-sm btn-danger" 
                                onclick="app.removeMember('${group._id}', '${m._id}')"
                                title="Remove Member">
                                ✕
                            </button>
                        ` : ''}
                    </div>
                </div>
            </div>
        `).join('');

        return `
            <div class="card">
                <h3>Group Members (${group.members.length})</h3>
                <div class="members-list mt-4">
                    ${membersList}
                </div>
                
                ${isAdmin && group.status === 'PLANNING' ? `
                    <div class="mt-4">
                        <h4>Manage Members</h4>
                        <form onsubmit="event.preventDefault(); app.addMemberByEmail('${group._id}', this.email.value)" class="mt-2">
                            <div class="form-group">
                                <label>Add Member by Email</label>
                                <div class="flex" style="gap: 0.5rem;">
                                    <input type="email" name="email" placeholder="member@example.com" required style="flex: 1;">
                                    <button type="submit" class="btn btn-primary">Add</button>
                                </div>
                            </div>
                        </form>
                        
                        <div class="mt-4">
                            <h4>Invitation Link</h4>
                            <p class="text-gray text-sm">Share this link with people you want to invite:</p>
                            <div class="invite-link-container mt-2">
                                <input type="text" id="invite-link-${group._id}" readonly 
                                    value="${group.inviteToken ? `${window.location.origin}/#/join/${group.inviteToken}` : 'Loading...'}" 
                                    style="flex: 1;">
                                <button class="btn btn-secondary" onclick="app.copyInviteLink('${group._id}')">Copy Link</button>
                            </div>
                            <button class="btn btn-secondary mt-2" onclick="app.generateInviteLink('${group._id}')">Generate/Refresh Link</button>
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
    }
};
