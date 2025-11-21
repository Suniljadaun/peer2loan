const API_URL = 'http://localhost:5000/api';

const app = {
    user: null,
    token: null,
    currentGroupId: null, // Track which group is currently displayed
    currentProofFile: null,

    init: async () => {
        // Check for hash routing first (e.g. invite links)
        const hash = window.location.hash.slice(1); // remove #
        if (hash.startsWith('/join/')) {
            const token = hash.split('/')[2];
            // If user is logged in, join immediately
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                app.user = JSON.parse(storedUser);
                app.updateNav();
                await app.fetchProfile(); // Wait for profile update
                app.navigate('join', { token });
                return;
            } else {
                // If not logged in, store token and redirect to register/login
                alert('Please login or register to join the group.');
                app.navigate('register');
                sessionStorage.setItem('pendingInviteToken', token);
                return;
            }
        }

        // Restore session
        const token = localStorage.getItem('token');
        const userStr = localStorage.getItem('user');
        if (token && userStr) {
            app.user = JSON.parse(userStr);
            app.token = token; // Ensure token is set
            await app.fetchProfile(); // Refresh profile & groups
            app.updateNav();
            app.navigate('dashboard');

            // Initial notification fetch
            // app.fetchNotifications(); // Assuming this function will be added later
            // Poll every minute
            // setInterval(() => app.fetchNotifications(), 60000); // Assuming this function will be added later
        } else {
            app.navigate('landing');
        }
    },

    // ========== Theme Management ==========

    theme: 'light',

    initTheme: () => {
        // Check localStorage first for manual override
        const savedTheme = localStorage.getItem('theme');

        if (savedTheme) {
            app.theme = savedTheme;
        } else {
            // Check system preference
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            app.theme = prefersDark ? 'dark' : 'light';
        }

        app.applyTheme();

        // Listen for system theme changes (only if no manual override)
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!localStorage.getItem('theme')) {
                app.theme = e.matches ? 'dark' : 'light';
                app.applyTheme();
            }
        });
    },

    applyTheme: () => {
        // Set data-theme attribute on root element
        document.documentElement.setAttribute('data-theme', app.theme);
        localStorage.setItem('theme', app.theme);

        // Update toggle button if exists
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.textContent = app.theme === 'dark' ? '☀️' : '🌙';
            themeToggle.setAttribute('aria-label',
                app.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        }
    },

    toggleTheme: () => {
        app.theme = app.theme === 'light' ? 'dark' : 'light';
        app.applyTheme();
    },

    // State Management
    state: {
        cache: new Map(),
        dirtyForms: new Set(),
        optimisticUpdates: new Map()
    },

    // Optimistic UI Updates
    optimisticUpdate: (key, updateFn, revertFn) => {
        const previousState = app.state.optimisticUpdates.get(key);
        app.state.optimisticUpdates.set(key, { revert: revertFn });
        updateFn();
        return async (apiCall) => {
            try {
                await apiCall();
                app.state.optimisticUpdates.delete(key);
            } catch (error) {
                console.error('Optimistic update failed, reverting...', error);
                revertFn();
                app.state.optimisticUpdates.delete(key);
                app.showToast(error.message, 'error');
            }
        };
    },

    // Simple Client-Side Cache
    fetchWithCache: async (url, options = {}, ttl = 60000) => {
        if (options.method && options.method !== 'GET') {
            return fetch(url, options);
        }

        const cacheKey = url;
        const cached = app.state.cache.get(cacheKey);
        const now = Date.now();

        if (cached && (now - cached.timestamp < ttl)) {
            console.log('Serving from cache:', url);
            return cached.response.clone();
        }

        const response = await fetch(url, options);
        if (response.ok) {
            app.state.cache.set(cacheKey, {
                response: response.clone(),
                timestamp: now
            });
        }
        return response;
    },

    // Dirty State Detection
    markFormDirty: (formId) => {
        app.state.dirtyForms.add(formId);
        const form = document.getElementById(formId);
        if (form) form.dataset.dirty = 'true';
    },

    clearFormDirty: (formId) => {
        app.state.dirtyForms.delete(formId);
        const form = document.getElementById(formId);
        if (form) delete form.dataset.dirty;
    },

    // Page Transitions
    navigate: async (view, params = {}) => {
        const main = document.getElementById('main-content');
        if (main) {
            main.classList.add('page-exit');
            await new Promise(r => setTimeout(r, 200)); // Wait for exit animation
            main.classList.remove('page-exit');
        }

        app.currentView = view;
        main.innerHTML = ''; // Clear current view

        switch (view) {
            case 'landing':
                main.innerHTML = app.views.landing();
                break;
            case 'login':
                main.innerHTML = app.views.login();
                break;
            case 'register':
                main.innerHTML = app.views.register();
                break;
            case 'dashboard':
                if (!app.user) return app.navigate('login');
                main.innerHTML = app.views.dashboard();
                app.loadDashboardData();
                break;
            case 'create-group':
                if (!app.user) return app.navigate('login');
                main.innerHTML = app.views.createGroup();
                break;
            case 'manage-members':
                if (!app.user) return app.navigate('login');
                main.innerHTML = app.views.manageMembers();
                app.loadMemberManagement(params.groupId);
                break;
            case 'join':
                if (!app.user) return app.navigate('login');
                main.innerHTML = app.views.joinGroup();
                app.joinViaInviteToken(params.token);
                break;
            case 'group-detail':
                if (!app.user) return app.navigate('login');
                // This would need an ID, simplified for now
                break;
            case 'ledger':
                if (!app.user) return app.navigate('login');
                main.innerHTML = '<div class="text-center">Loading Ledger...</div>';
                app.loadLedger(params.groupId);
                break;
            case 'group-info':
                if (!app.user) return app.navigate('login');
                main.innerHTML = '<div class="text-center">Loading Group Info...</div>';
                app.loadGroupInfo(params.groupId);
                break;
            case 'disputes':
                if (!app.user) return app.navigate('login');
                main.innerHTML = '<div class="text-center">Loading Disputes...</div>';
                app.loadDisputes(params.groupId);
                break;
        }

        // Scroll to top when navigating to make the view change obvious
        window.scrollTo(0, 0);

        // Handle hash-based routing
        window.location.hash = view;
    },

    getAuthHeaders: () => {
        const headers = { 'Content-Type': 'application/json' };
        if (app.token) {
            headers['Authorization'] = `Bearer ${app.token}`;
        }
        return headers;
    },

    updateNav: () => {
        const searchBar = document.getElementById('search-bar-container');

        if (app.user) {
            document.getElementById('nav-login').classList.add('hidden');
            document.getElementById('nav-back').classList.remove('hidden');
            document.getElementById('nav-dashboard').classList.remove('hidden');

            // Only show Create Group if user is not in any group
            if (!app.user.groups || app.user.groups.length === 0) {
                document.getElementById('nav-create').classList.remove('hidden');
            } else {
                document.getElementById('nav-create').classList.add('hidden');
            }

            document.getElementById('nav-logout').classList.remove('hidden');

            // Show global search
            if (searchBar) searchBar.style.display = 'block';
        } else {
            document.getElementById('nav-login').classList.remove('hidden');
            document.getElementById('nav-back').classList.add('hidden');
            document.getElementById('nav-dashboard').classList.add('hidden');
            document.getElementById('nav-create').classList.add('hidden');
            document.getElementById('nav-logout').classList.add('hidden');

            // Hide global search
            if (searchBar) searchBar.style.display = 'none';
        }
    },

    // Helper function for authenticated fetch requests
    fetchWithAuth: async (url, options = {}) => {
        const headers = {
            ...options.headers
        };

        // Only set Content-Type to json if it's not FormData
        if (!(options.body instanceof FormData) && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        if (app.token) {
            headers['Authorization'] = `Bearer ${app.token}`;
        }

        return fetch(url, {
            ...options,
            headers
        });
    },

    handleProofUpload: (input) => {
        if (input.files && input.files[0]) {
            app.currentProofFile = input.files[0];
            alert(`Proof "${input.files[0].name}" selected! Now click "Make Payment" to submit it.`);
        }
    },

    fetchProfile: async () => {

        try {
            const res = await app.fetchWithAuth(`${API_URL}/profile`);
            if (res && res.ok) {
                const user = await res.json();
                app.user = user;
                localStorage.setItem('user', JSON.stringify(user));
                app.updateNav();
            } else {
                // If fetchWithAuth returns a non-ok response, it means authentication failed or server error
                console.error('Failed to fetch profile:', res ? res.statusText : 'Network error or unauthenticated');

                if (res && res.status === 401) {
                    console.log('Session expired or invalid. Logging out...');
                    app.logout();
                    return;
                }

                throw new Error('Failed to fetch profile');
            }
        } catch (err) {
            console.error('Failed to fetch profile:', err);
            throw err; // Re-throw to propagate the error if needed
        }
    },

    login: async (email, password) => {
        try {
            const res = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (res.ok) {
                app.user = data.user;
                app.token = data.token;
                localStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('token', data.token);
                app.updateNav();

                // Fetch full profile with groups before navigating
                await app.fetchProfile();

                app.navigate('dashboard');

                // Check for pending invite
                const pendingToken = sessionStorage.getItem('pendingInviteToken');
                if (pendingToken) {
                    sessionStorage.removeItem('pendingInviteToken');
                    app.joinViaInviteToken(pendingToken);
                }
            } else {
                alert(data.error);
            }
        } catch (err) {
            console.error(err);
            alert('Login failed');
        }
    },

    logout: () => {
        app.user = null;
        app.token = null;
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        app.updateNav();
        app.navigate('landing');
    },

    register: async (name, email, password) => {
        try {
            const res = await fetch(`${API_URL}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password })
            });
            const data = await res.json();
            if (res.ok) {
                // Auto-login after registration
                app.user = data.user;
                app.token = data.token;
                localStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('token', data.token);
                app.updateNav();

                // Check for pending invite
                const pendingToken = sessionStorage.getItem('pendingInviteToken');
                console.log('Pending Invite Token:', pendingToken);

                if (pendingToken) {
                    sessionStorage.removeItem('pendingInviteToken');
                    await app.fetchProfile();
                    console.log('Joining group via token...');
                    await app.joinViaInviteToken(pendingToken);
                } else {
                    alert('Registration successful!');
                    app.navigate('dashboard');
                }
            } else {
                alert(data.error);
            }
        } catch (err) {
            console.error(err);
            alert('Registration failed');
        }
    },

    createGroup: async (name, amount, cycles) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups`, {
                method: 'POST',
                body: JSON.stringify({
                    name,
                    contributionAmount: Number(amount),
                    totalCycles: Number(cycles)
                })
            });

            const data = await res.json();
            if (res.ok) {
                // Update user's groups array
                app.user.groups = app.user.groups || [];
                app.user.groups.push(data); // Push the whole group object now
                localStorage.setItem('user', JSON.stringify(app.user));

                alert('Group created!');
                app.navigate('dashboard');
            } else {
                alert(data.error || 'Failed to create group');
            }
        } catch (err) {
            console.error(err);
            alert('Failed to create group');
        }
    },

    addMemberByEmail: async (groupId, email) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/members`, {
                method: 'POST',
                body: JSON.stringify({ email })
            });

            const data = await res.json();

            if (!res.ok) {
                app.showToast(data.error || 'Failed to add member', 'error');
                return;
            }

            app.showToast('Member added successfully', 'success');
            app.views.groupDetails(groupId); // Refresh
        } catch (err) {
            console.error(err);
            app.showToast('Failed to add member', 'error');
        }
    },

    removeMember: async (groupId, memberId) => {
        if (!confirm('Are you sure you want to remove this member?')) return;

        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/members/${memberId}`, {
                method: 'DELETE'
            });

            const data = await res.json();

            if (!res.ok) {
                app.showToast(data.error || 'Failed to remove member', 'error');
                return;
            }

            app.showToast('Member removed successfully', 'success');
            app.views.groupDetails(groupId); // Refresh
        } catch (err) {
            console.error(err);
            app.showToast('Failed to remove member', 'error');
        }
    },

    generateInviteLink: async (groupId, silent = false) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/invite`, {
                method: 'POST'
            });
            const data = await res.json();
            if (res.ok) {
                const input = document.getElementById(`invite-link-${groupId}`);
                if (input) input.value = data.inviteUrl;
                if (!silent) alert('Invite link generated!');
            } else {
                if (!silent) alert(data.error || 'Failed to generate link');
            }
        } catch (err) {
            console.error(err);
            if (!silent) alert('Failed to generate invite link');
        }
    },

    copyInviteLink: (groupId) => {
        const input = document.getElementById(`invite-link-${groupId}`);
        input.select();
        document.execCommand('copy');
        alert('Invite link copied to clipboard!');
    },

    joinViaInviteToken: async (token) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/join/${token}`, {
                method: 'POST'
            });
            const data = await res.json();
            if (res.ok) {
                // Update user's groups
                app.user.groups = app.user.groups || [];
                app.user.groups.push(data.group);
                localStorage.setItem('user', JSON.stringify(app.user));

                alert('Successfully joined the group!');
                app.navigate('dashboard');
            } else {
                alert(data.error || 'Failed to join group');
                app.navigate('dashboard');
            }
        } catch (err) {
            console.error(err);
            alert('Failed to join group');
            app.navigate('dashboard');
        }
    },

    loadMemberManagement: async (groupId) => {
        const container = document.getElementById('member-management-content');
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}`);
            const group = await res.json();
            const isAdmin = group.adminId === app.user._id;

            container.innerHTML = MemberManagement.render(group, isAdmin);

            // Auto-load invite link if admin and not already present
            if (isAdmin && !group.inviteToken) {
                app.generateInviteLink(groupId, true); // true = silent mode
            }
        } catch (err) {
            console.error(err);
            container.innerHTML = '<p class="text-center text-danger">Error loading member data.</p>';
        }
    },

    loadLedger: async (groupId) => {
        if (!groupId && app.user.groups && app.user.groups.length > 0) {
            groupId = app.user.groups[0]._id || app.user.groups[0];
        }

        if (!groupId) {
            alert('Group ID missing for ledger');
            return;
        }

        try {
            const res = await fetch(`${API_URL}/groups/${groupId}/ledger`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const ledgerData = await res.json();
            document.getElementById('main-content').innerHTML = Ledger.render(ledgerData);
        } catch (err) {
            console.error(err);
            document.getElementById('main-content').innerHTML = '<p class="text-center text-danger">Error loading ledger</p>';
        }
    },

    loadGroupInfo: async (groupId) => {
        const container = document.getElementById('main-content');
        try {
            const gId = groupId || app.currentGroupId;
            const res = await app.fetchWithAuth(`${API_URL}/groups/${gId}`);
            const group = await res.json();

            if (res.ok) {
                const isAdmin = group.adminId === app.user._id;
                container.innerHTML = GroupInfo.render(group, isAdmin);
            } else {
                container.innerHTML = `<p class="text-center text-danger">${group.error || 'Failed to load group info'}</p>`;
            }
        } catch (err) {
            console.error(err);
            container.innerHTML = '<p class="text-center text-danger">Error loading group info.</p>';
        }
    },

    loadAuditLogs: async (groupId) => {
        if (!groupId && app.user.groups && app.user.groups.length > 0) {
            groupId = app.user.groups[0]._id || app.user.groups[0];
        }

        if (!groupId) {
            alert('Group ID missing');
            return;
        }

        try {
            const res = await fetch(`${API_URL}/groups/${groupId}/audit-logs`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });

            if (!res.ok) {
                throw new Error('Failed to fetch logs');
            }

            const logs = await res.json();
            // Ensure logs is an array
            if (!Array.isArray(logs)) {
                console.error('Logs is not an array:', logs);
                throw new Error('Invalid logs format');
            }

            document.getElementById('main-content').innerHTML = AuditLogs.render(logs);
        } catch (err) {
            console.error(err);
            alert('Failed to load audit logs');
        }
    },

    openPaymentModal: (cycleId, amount) => {
        const modalHtml = `
            <div class="modal-backdrop" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
                <div class="card" style="max-width: 400px; width: 100%; margin: 20px;">
                    <h3 class="mb-4">Make Payment</h3>
                    <div class="form-group">
                        <label>Amount (₹)</label>
                        <input type="number" id="payment-amount" value="${amount}" class="form-control" readonly>
                    </div>
                    <div class="form-group">
                        <label>Transaction Reference</label>
                        <input type="text" id="payment-ref" class="form-control" placeholder="Bank Ref / UPI ID">
                    </div>
                    <div class="flex justify-end gap-2 mt-4">
                        <button class="btn btn-secondary" onclick="app.closeModal()">Cancel</button>
                        <button class="btn btn-primary" onclick="app.submitPayment('${cycleId}')">Submit Payment</button>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('modal-container').innerHTML = modalHtml;
    },

    submitPayment: async (cycleId) => {
        const amount = document.getElementById('payment-amount').value;
        const reference = document.getElementById('payment-ref').value;

        if (!reference) return alert('Transaction Reference is required');

        // Get group ID from current user's group (simplified)
        const groupId = app.user.groups[0]._id;

        await app.makePayment(groupId, cycleId, amount, reference);
        app.closeModal();
    },

    makePayment: async (groupId, cycleId, amount, reference) => {
        try {
            let options = {
                method: 'POST'
            };

            if (app.currentProofFile) {
                const formData = new FormData();
                formData.append('groupId', groupId);
                formData.append('cycleId', cycleId);
                formData.append('amount', amount);
                formData.append('transactionReference', reference);
                formData.append('proofFile', app.currentProofFile);
                options.body = formData;
                // Content-Type header will be automatically handled by browser for FormData
            } else {
                options.body = JSON.stringify({
                    groupId,
                    cycleId,
                    amount: Number(amount),
                    transactionReference: reference,
                    proofUrl: 'http://mock-proof.com/receipt.jpg' // Fallback mock proof
                });
            }

            const res = await app.fetchWithAuth(`${API_URL}/cycles/${cycleId}/pay`, options);

            const data = await res.json();
            if (res.ok) {
                alert('Payment recorded successfully!');
                app.currentProofFile = null; // Reset after success
                // Reset file input if exists
                const fileInput = document.getElementById('proof-upload');
                if (fileInput) fileInput.value = '';

                app.loadDashboardData(); // Reload to update UI
            } else {
                alert(data.error || 'Failed to record payment');
            }
        } catch (err) {
            console.error(err);
            alert('Failed to record payment');
        }
    },

    loadDashboardData: async () => {
        // Refresh profile to get latest groups
        await app.fetchProfile();

        // Fetch user groups
        // For prototype, we just fetch the first group in user's list or all groups
        // This is a simplification
        const container = document.getElementById('dashboard-content');
        if (!app.user.groups || app.user.groups.length === 0) {
            container.innerHTML = '<div class="text-center mt-8"><h3>You are not in any groups yet.</h3><p class="text-gray">Create a group or ask an admin to invite you.</p></div>';
            return;
        }

        // Fetch details for the selected group (or first group if none selected)
        // app.user.groups might contain objects or just IDs depending on how it was loaded
        let groupId = app.currentGroupId;

        if (!groupId) {
            const firstGroup = app.user.groups[0];
            groupId = (firstGroup && firstGroup._id) ? firstGroup._id : firstGroup;
            app.currentGroupId = groupId; // Remember this selection
        }

        console.log('Loading Dashboard for Group ID:', groupId);

        try {
            // Always fetch fresh group data to ensure status is up to date
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}`);
            const group = await res.json();

            const cyclesRes = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/cycles`);
            const cycles = await cyclesRes.json();
            console.log('Cycles:', cycles);

            // Fetch user's payments for the current cycle to check if they've paid
            let myPayments = [];
            let allPayments = [];
            if (cycles.length > 0) {
                const currentCycle = cycles.find(c => c.status === 'ACTIVE');
                console.log('Current Cycle:', currentCycle);
                if (currentCycle) {
                    const paymentsRes = await app.fetchWithAuth(`${API_URL}/cycles/${currentCycle._id}/payments`);
                    allPayments = await paymentsRes.json();
                    console.log('All Payments:', allPayments);
                    myPayments = allPayments.filter(p => {
                        const pMemberId = p.memberId._id || p.memberId;
                        return pMemberId.toString() === app.user._id.toString();
                    });
                    console.log('My Payments:', myPayments);
                }
            }

            // Fetch penalties for this group
            let penalties = [];
            try {
                const penaltiesRes = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/penalties`);
                penalties = await penaltiesRes.json();
                console.log('Penalties:', penalties);
            } catch (err) {
                console.warn('Could not fetch penalties:', err);
            }

            app.renderDashboard(group, cycles, myPayments, allPayments, penalties);
        } catch (err) {
            console.error('Dashboard Load Error:', err);
            container.innerHTML = '<p class="text-center text-danger">Error loading dashboard data. Check console.</p>';
        }
    },

    startGroup: async (groupId) => {
        if (!confirm('Are you sure you want to start the group? This will generate the cycle schedule.')) return;

        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/start`, {
                method: 'POST'
            });
            const data = await res.json();
            if (res.ok) {
                alert('Group started successfully!');
                app.loadDashboardData();
            } else {
                alert(data.error || 'Failed to start group');
            }
        } catch (err) {
            console.error(err);
            alert('Failed to start group');
        }
    },

    verifyPayment: async (paymentId) => {
        if (!confirm('Verify this payment? This will add it to the pot.')) return;

        try {
            const res = await app.fetchWithAuth(`${API_URL}/payments/${paymentId}/verify`, {
                method: 'POST'
            });

            const data = await res.json();
            if (res.ok) {
                alert('Payment verified!');
                app.loadDashboardData();
            } else {
                alert(data.error || 'Verification failed');
            }
        } catch (err) {
            console.error(err);
            alert('Error verifying payment');
        }
    },

    openPayoutModal: (cycleId, recipientId, amount) => {
        const modalHtml = `
            <div class="modal-backdrop" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
                <div class="card" style="max-width: 500px; width: 100%; margin: 20px;">
                    <h3 class="mb-4">Execute Payout</h3>
                    <p class="text-sm text-gray-600 mb-4">Confirm payout to release funds. Reference and Proof are optional for testing.</p>
                    <div class="form-group">
                        <label>Recipient ID</label>
                        <input type="text" id="payout-recipient" value="${recipientId}" class="form-control" ${recipientId ? 'readonly' : ''}>
                    </div>
                    <div class="form-group">
                        <label>Amount (₹)</label>
                        <input type="number" id="payout-amount" value="${amount}" class="form-control" readonly>
                    </div>
                    <div class="form-group">
                        <label>Transaction Reference (Optional)</label>
                        <input type="text" id="payout-ref" class="form-control" placeholder="Auto-generated if empty">
                    </div>
                    <div class="form-group">
                        <label>Proof URL (Optional)</label>
                        <input type="text" id="payout-proof" class="form-control" placeholder="http://...">
                    </div>
                    <div class="flex justify-end gap-2 mt-4">
                        <button class="btn btn-secondary" onclick="app.closeModal()">Cancel</button>
                        <button class="btn btn-success" onclick="app.executePayout('${cycleId}', '${recipientId}')">Confirm Payout</button>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('modal-container').innerHTML = modalHtml;
    },

    closeModal: () => {
        document.getElementById('modal-container').innerHTML = '';
    },

    executePayout: async (cycleId, recipientId) => {
        let reference = document.getElementById('payout-ref').value;
        const proofUrl = document.getElementById('payout-proof').value;

        if (!reference) {
            reference = `AUTO-PAYOUT-${Date.now()}`;
        }

        try {
            const res = await app.fetchWithAuth(`${API_URL}/cycles/${cycleId}/payout`, {
                method: 'POST',
                body: JSON.stringify({
                    recipientId,
                    transactionReference: reference,
                    proofUrl
                })
            });

            const data = await res.json();
            if (res.ok) {
                alert('Payout executed successfully!');
                app.closeModal();
                app.loadDashboardData();
            } else {
                alert(data.error || 'Payout failed');
            }
        } catch (err) {
            console.error(err);
            alert('Error executing payout');
        }
    },

    waivePenalty: async (penaltyId) => {
        if (!confirm('Are you sure you want to waive this penalty?')) return;
        try {
            const res = await fetch(`${API_URL}/penalties/${penaltyId}/waive`, {
                method: 'POST',
                headers: { 'x-user-id': app.user._id }
            });
            if (res.ok) {
                alert('Penalty waived.');
                app.loadDashboardData();
            } else {
                alert('Failed to waive penalty');
            }
        } catch (err) {
            console.error(err);
            alert('Error waiving penalty');
        }
    },

    clearArrear: async (arrearId) => {
        if (!confirm('Mark this arrear as cleared?')) return;
        try {
            const res = await fetch(`${API_URL}/arrears/${arrearId}/clear`, {
                method: 'POST',
                headers: { 'x-user-id': app.user._id }
            });
            if (res.ok) {
                alert('Arrear cleared.');
                app.loadDashboardData();
            } else {
                alert('Failed to clear arrear');
            }
        } catch (err) {
            console.error(err);
            alert('Error clearing arrear');
        }
    },

    renderDashboard: (group, cycles, myPayments, allPayments, penalties = []) => {
        document.getElementById('dashboard-content').innerHTML = Dashboard.render(group, cycles, myPayments, allPayments, penalties);
    },

    openDisputeModal: () => {
        const modalHtml = `
            <div class="modal-backdrop" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
                <div class="card" style="max-width: 500px; width: 100%; margin: 20px;">
                    <h3 class="mb-4">Raise a Dispute</h3>
                    <div class="form-group">
                        <label>Reason</label>
                        <textarea id="dispute-reason" class="form-control" rows="3"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 mt-4">
                        <button class="btn btn-secondary" onclick="app.closeModal()">Cancel</button>
                        <button class="btn btn-danger" onclick="app.submitDispute()">Submit Dispute</button>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('modal-container').innerHTML = modalHtml;
    },

    submitDispute: async () => {
        const reason = document.getElementById('dispute-reason').value;
        if (!reason) return alert('Reason is required');

        // Safely get groupId
        let groupId = null;
        if (app.user.groups && app.user.groups.length > 0) {
            groupId = app.user.groups[0]._id || app.user.groups[0];
        }

        if (!groupId) return alert('No group found to raise dispute');

        try {
            const res = await fetch(`${API_URL}/disputes`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': app.user._id
                },
                body: JSON.stringify({
                    groupId: groupId,
                    targetId: groupId, // General group dispute for now
                    targetModel: 'Cycle', // Simplification
                    reason
                })
            });
            if (res.ok) {
                alert('Dispute raised successfully.');
                app.closeModal();
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to raise dispute');
            }
        } catch (err) {
            console.error(err);
            alert('Error raising dispute');
        }
    },

    swapTurns: async (cycleId1, cycleId2) => {
        if (!confirm('Swap payout turns for these cycles?')) return;
        try {
            const res = await fetch(`${API_URL}/cycles/swap`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': app.user._id
                },
                body: JSON.stringify({ cycleId1, cycleId2 })
            });
            if (res.ok) {
                alert('Turns swapped successfully.');
                app.loadDashboardData();
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to swap turns');
            }
        } catch (err) {
            console.error(err);
            alert('Error swapping turns');
        }
    },

    checkPenalties: async (groupId) => {
        if (!confirm('Check and apply penalties for late payments? This will identify members who haven\'t paid after the grace period.')) return;

        try {
            const res = await app.fetchWithAuth(`${API_URL}/penalties/check-all`, {
                method: 'POST'
            });

            const data = await res.json();
            if (res.ok) {
                alert('Penalty check completed! ' + data.message);
                app.loadDashboardData(); // Refresh to show new penalties
            } else {
                alert(data.error || 'Failed to check penalties');
            }
        } catch (err) {
            console.error(err);
            alert('Error checking penalties');
        }
    },

    waivePenalty: async (penaltyId) => {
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
    },

    switchGroup: (groupId) => {
        app.currentGroupId = groupId;
        app.loadDashboardData();
    },

    downloadAuditPack: async (groupId) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/audit-pack`);
            const data = await res.json();

            if (res.ok) {
                // Convert the audit pack to a formatted JSON string
                const jsonStr = JSON.stringify(data, null, 2);
                const blob = new Blob([jsonStr], { type: 'application/json' });
                const url = window.URL.createObjectURL(blob);

                // Create a temporary download link and trigger it
                const a = document.createElement('a');
                a.href = url;
                a.download = `audit-pack-${groupId}-${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);

                alert('Audit pack downloaded successfully!');
            } else {
                alert(data.error || 'Failed to download audit pack');
            }
        } catch (err) {
            console.error(err);
            alert('Error downloading audit pack');
        }
    },

    exportGroupData: async (groupId, type) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/export?type=${type}`);

            if (res.ok) {
                const csvData = await res.text();
                const blob = new Blob([csvData], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);

                // Create temporary download link
                const a = document.createElement('a');
                a.href = url;
                a.download = `${type}-${groupId}-${Date.now()}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            } else {
                const error = await res.json();
                alert(error.error || 'Failed to export data');
            }
        } catch (err) {
            console.error(err);
            alert('Error exporting data');
        }
    },

    loadDisputes: async (groupId) => {
        const container = document.getElementById('main-content');
        try {
            const gId = groupId || app.currentGroupId;
            const res = await app.fetchWithAuth(`${API_URL}/groups/${gId}/disputes`);
            const disputes = await res.json();

            if (res.ok) {
                // Check if user is admin
                const groupRes = await app.fetchWithAuth(`${API_URL}/groups/${gId}`);
                const group = await groupRes.json();
                const isAdmin = group.adminId === app.user._id;

                container.innerHTML = Disputes.render(disputes, isAdmin);
            } else {
                container.innerHTML = `<p class="text-center text-danger">${disputes.error || 'Failed to load disputes'}</p>`;
            }
        } catch (err) {
            console.error(err);
            container.innerHTML = '<p class="text-center text-danger">Error loading disputes.</p>';
        }
    },

    resolveDispute: async (disputeId) => {
        const resolution = prompt('Enter resolution notes:');
        if (!resolution) return;

        try {
            const res = await app.fetchWithAuth(`${API_URL}/disputes/${disputeId}/resolve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'RESOLVED', notes: resolution })
            });

            if (res.ok) {
                alert('Dispute resolved successfully');
                app.loadDisputes(); // Reload current group disputes
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to resolve dispute');
            }
        } catch (err) {
            console.error(err);
            alert('Error resolving dispute');
        }
    }, // Added comma here

    confirmMembership: async (groupId) => {
        try {
            const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}/confirm-membership`, {
                method: 'POST'
            });
            const data = await res.json();

            if (res.ok) {
                alert('Membership confirmed! Welcome to the group.');
                await app.fetchProfile(); // Refresh profile to update status
                app.navigate('dashboard'); // Reload dashboard
            } else {
                alert(data.error || 'Failed to confirm membership');
            }
        } catch (err) {
            console.error(err);
            alert('Error confirming membership');
        }
    },

    fetchNotifications: async () => {
        if (!app.user) return;
        try {
            const res = await fetch(`${API_URL}/notifications`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            if (res.ok) {
                const notifications = await res.json();
                const unreadCount = notifications.filter(n => !n.isRead).length;
                const badge = document.getElementById('notification-count');
                if (badge) {
                    badge.innerText = unreadCount;
                    badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
                }
                return notifications;
            }
        } catch (err) {
            console.error('Error fetching notifications:', err);
        }
        return [];
    },

    openNotificationModal: async () => {
        const notifications = await app.fetchNotifications();
        const listHtml = notifications.length > 0 ? notifications.map(n => `
            <div class="p-3 border-b ${n.isRead ? 'bg-gray-50' : 'bg-white'}" style="opacity: ${n.isRead ? 0.7 : 1}">
                <div class="flex justify-between">
                    <strong>${n.title}</strong>
                    <small class="text-gray-500">${new Date(n.createdAt).toLocaleDateString()}</small>
                </div>
                <p class="text-sm mt-1">${n.message}</p>
                ${!n.isRead ? `<button class="btn btn-xs btn-link text-blue-600" onclick="app.markNotificationRead('${n._id}')">Mark as Read</button>` : ''}
            </div>
        `).join('') : '<p class="p-4 text-center text-gray-500">No notifications.</p>';

        const modalHtml = `
            <div class="modal-backdrop" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
                <div class="card" style="max-width: 500px; width: 100%; margin: 20px; max-height: 80vh; display: flex; flex-direction: column;">
                    <div class="flex justify-between items-center mb-4">
                        <h3>Notifications</h3>
                        <button class="btn btn-sm btn-secondary" onclick="app.markAllNotificationsRead()">Mark All Read</button>
                    </div>
                    <div style="overflow-y: auto; flex: 1;">
                        ${listHtml}
                    </div>
                    <div class="mt-4 text-right">
                        <button class="btn btn-secondary" onclick="app.closeModal()">Close</button>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('modal-container').innerHTML = modalHtml;
    },

    markNotificationRead: async (id) => {
        try {
            await fetch(`${API_URL}/notifications/${id}/read`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            app.openNotificationModal(); // Refresh modal
            app.fetchNotifications(); // Refresh badge
        } catch (err) {
            console.error(err);
        }
    },

    markAllNotificationsRead: async () => {
        try {
            await fetch(`${API_URL}/notifications/read-all`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            app.openNotificationModal(); // Refresh modal
            app.fetchNotifications(); // Refresh badge
        } catch (err) {
            console.error(err);
        }
    },

    openPaymentModal: (cycleId, contributionAmount) => {
        const modalHtml = `
            <div class="modal-backdrop" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
                <div class="card" style="max-width: 500px; width: 100%; margin: 20px;">
                    <h3 class="mb-4">Make Payment</h3>
                    <form onsubmit="event.preventDefault(); app.submitPayment('${cycleId}')">
                        <div class="form-group">
                            <label>Amount (₹)</label>
                            <input type="number" id="payment-amount" value="${contributionAmount}" class="form-control" readonly>
                        </div>
                        <div class="form-group">
                            <label>Transaction Reference *</label>
                            <input type="text" id="payment-ref" class="form-control" placeholder="Bank Ref / UPI ID" required>
                        </div>
                        <div class="form-group">
                            <label>Payment Method</label>
                            <select id="payment-method" class="form-control">
                                <option value="BANK_TRANSFER">Bank Transfer</option>
                                <option value="UPI">UPI</option>
                                <option value="CASH">Cash</option>
                                <option value="OTHER">Other</option>
                            </select>
                        </div>
                        <div class="flex justify-end gap-2 mt-4">
                            <button type="button" class="btn btn-secondary" onclick="app.closeModal()">Cancel</button>
                            <button type="submit" class="btn btn-primary">Submit Payment</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.getElementById('modal-container').innerHTML = modalHtml;
    },

    submitPayment: async (cycleId) => {
        const amount = document.getElementById('payment-amount').value;
        const reference = document.getElementById('payment-ref').value;
        const method = document.getElementById('payment-method').value;

        if (!reference) return alert('Transaction reference is required');

        const groupId = app.user.groups[0]._id;
        await app.makePayment(groupId, cycleId, amount, reference);
        app.closeModal();
    },

    views: {
        landing: () => `
            <div class="hero-section">
                <div class="hero-content">
                    <h1 class="hero-title">Community Lending<br>Made Simple</h1>
                    <p class="hero-subtitle">Create groups, pool funds, and grow together with Peer2Loan.</p>
                    <div class="hero-actions">
                        <button class="btn btn-primary btn-lg" onclick="app.navigate('register')">Get Started</button>
                        <button class="btn btn-secondary btn-lg" onclick="app.navigate('login')">Login</button>
                    </div>
                </div>
                
                <div class="hero-animation-container">
                    <div class="orbit-system">
                        <div class="central-pot">
                            <span class="pot-icon">💰</span>
                        </div>
                        <div class="orbit-ring ring-1"></div>
                        <div class="orbit-ring ring-2"></div>
                        
                        <!-- Orbiting Users -->
                        <div class="user-node node-1">👤</div>
                        <div class="user-node node-2">👤</div>
                        <div class="user-node node-3">👤</div>
                        <div class="user-node node-4">👤</div>
                        <div class="user-node node-5">👤</div>

                        <!-- Floating Currency Particles -->
                        <div class="currency-particle p-1">₹</div>
                        <div class="currency-particle p-2">₹</div>
                        <div class="currency-particle p-3">₹</div>
                    </div>
                </div>
            </div>
        `,
        login: () => `
            <div class="card" style="max-width: 400px; margin: 0 auto;">
                <h2 class="text-center mb-4">Login</h2>
                <form onsubmit="event.preventDefault(); app.login(this.email.value, this.password.value)">
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" name="email" required>
                    </div>
                    <div class="form-group">
                        <label>Password</label>
                        <input type="password" name="password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%">Login</button>
                </form>
                <p class="mt-4 text-center">Don't have an account? <a href="#" onclick="app.navigate('register')">Register</a></p>
            </div>
        `,
        register: () => `
            <div class="card" style="max-width: 400px; margin: 0 auto;">
                <h2 class="text-center mb-4">Register</h2>
                <form onsubmit="event.preventDefault(); app.register(this.name.value, this.email.value, this.password.value)">
                    <div class="form-group">
                        <label>Name</label>
                        <input type="text" name="name" required>
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" name="email" required>
                    </div>
                    <div class="form-group">
                        <label>Password</label>
                        <input type="password" name="password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%">Register</button>
                </form>
                <p class="mt-4 text-center">Already have an account? <a href="#" onclick="app.navigate('login')">Login</a></p>
            </div>
        `,
        dashboard: () => `
            <h2 class="mb-4">Group Overview</h2>
            <div id="dashboard-content">
                <p class="text-center">Loading...</p>
            </div>
        `,
        createGroup: () => `
            <div class="card" style="max-width: 600px; margin: 0 auto;">
                <h2 class="mb-4">Create New Group</h2>
                <form onsubmit="event.preventDefault(); app.createGroup(this.name.value, this.amount.value, this.cycles.value)">
                    <div class="form-group">
                        <label>Group Name</label>
                        <input type="text" name="name" required>
                    </div>
                    <div class="form-group">
                        <label>Monthly Contribution Amount (₹)</label>
                        <input type="number" name="amount" required>
                    </div>
                    <div class="form-group">
                        <label>Total Cycles (Months)</label>
                        <input type="number" name="cycles" required>
                    </div>
                    <button type="submit" class="btn btn-primary">Create Group</button>
                    <button type="button" class="btn btn-secondary" onclick="app.navigate('dashboard')">Cancel</button>
                </form>
            </div>
        `,
        manageMembers: () => `
            <h2 class="mb-4">Manage Group Members</h2>
            <div id="member-management-content">
                <p class="text-center">Loading...</p>
            </div>
            <button class="btn btn-secondary mt-4" onclick="app.navigate('dashboard')">Back to Dashboard</button>
        `,
        joinGroup: () => `
            <div class="card" style="max-width: 600px; margin: 0 auto; text-align: center;">
                <h2 class="mb-4">Joining Group...</h2>
                <p>Please wait while we add you to the group.</p>
            </div>
        `
    }
};

// Expose app to global scope for inline onclick handlers
window.app = app;

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', app.init);
