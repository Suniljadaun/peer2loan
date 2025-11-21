// Search.js - Global Fuzzy Search Component
// Fuzzy matching autocomplete search across all entities

const Search = {
    searchData: [],
    selectedIndex: -1,
    isOpen: false,
    debounceTimer: null,

    // Initialize search
    init: () => {
        const searchInput = document.getElementById('global-search-input');
        if (!searchInput) return;

        searchInput.addEventListener('input', Search.handleInput);
        searchInput.addEventListener('keydown', Search.handleKeyDown);
        searchInput.addEventListener('focus', () => {
            if (searchInput.value) Search.performSearch(searchInput.value);
        });

        // Close search on outside click
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-bar-container')) {
                Search.close();
            }
        });
    },

    // Handle input with debouncing
    handleInput: (e) => {
        const query = e.target.value;

        clearTimeout(Search.debounceTimer);

        if (query.length < 2) {
            Search.close();
            return;
        }

        // Debounce search by 300ms
        Search.debounceTimer = setTimeout(() => {
            Search.performSearch(query);
        }, 300);
    },

    // Handle keyboard navigation
    handleKeyDown: (e) => {
        const results = document.querySelectorAll('.search-result-item');

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                Search.selectedIndex = Math.min(Search.selectedIndex + 1, results.length - 1);
                Search.updateSelection();
                break;

            case 'ArrowUp':
                e.preventDefault();
                Search.selectedIndex = Math.max(Search.selectedIndex - 1, -1);
                Search.updateSelection();
                break;

            case 'Enter':
                e.preventDefault();
                if (Search.selectedIndex >= 0 && results[Search.selectedIndex]) {
                    Search.selectResult(Search.selectedIndex);
                }
                break;

            case 'Escape':
                Search.close();
                break;
        }
    },

    // Update visual selection
    updateSelection: () => {
        const results = document.querySelectorAll('.search-result-item');
        results.forEach((result, index) => {
            result.classList.toggle('selected', index === Search.selectedIndex);
        });

        // Scroll selected item into view
        if (Search.selectedIndex >= 0 && results[Search.selectedIndex]) {
            results[Search.selectedIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    },

    // Perform fuzzy search
    performSearch: async (query) => {
        // Build search data from current app state
        await Search.buildSearchData();

        const normalizedQuery = query.toLowerCase();
        const results = [];

        // Search across all entities
        Search.searchData.forEach(item => {
            const score = Search.fuzzyMatch(normalizedQuery, item.searchText.toLowerCase());
            if (score > 0) {
                results.push({ ...item, score });
            }
        });

        // Sort by score (descending)
        results.sort((a, b) => b.score - a.score);

        // Take top 20 results
        const topResults = results.slice(0, 20);

        Search.render(topResults, query);
    },

    // Fuzzy matching algorithm (Levenshtein-based)
    fuzzyMatch: (query, target) => {
        // Simple contains check first
        if (target.includes(query)) {
            return 100 - (target.indexOf(query) * 5); // Earlier matches score higher
        }

        // Fuzzy match - count matching characters in sequence
        let queryIndex = 0;
        let matchCount = 0;

        for (let i = 0; i < target.length && queryIndex < query.length; i++) {
            if (target[i] === query[queryIndex]) {
                matchCount++;
                queryIndex++;
            }
        }

        // Score based on percentage of query matched
        const matchPercentage = (matchCount / query.length) * 100;

        // Only return results above 50% match
        return matchPercentage >= 50 ? matchPercentage : 0;
    },

    // Build searchable data from app state
    buildSearchData: async () => {
        Search.searchData = [];

        if (!app.user || !app.user.groups) return;

        // Get all groups
        for (const group of app.user.groups) {
            const groupId = group._id || group;
            let groupData = group;

            // Fetch full group data if we only have ID
            if (typeof group === 'string') {
                try {
                    const res = await app.fetchWithAuth(`${API_URL}/groups/${groupId}`);
                    groupData = await res.json();
                } catch (e) {
                    continue;
                }
            }

            // Add group to search
            Search.searchData.push({
                type: 'group',
                id: groupData._id,
                title: groupData.name,
                subtitle: `${groupData.members?.length || 0} members · ${groupData.totalCycles} cycles`,
                searchText: groupData.name,
                action: () => app.navigate('dashboard')
            });

            // Add members to search
            if (groupData.members) {
                groupData.members.forEach(member => {
                    const memberData = member.userId || member;
                    Search.searchData.push({
                        type: 'member',
                        id: memberData._id,
                        title: memberData.name,
                        subtitle: memberData.email,
                        searchText: `${memberData.name} ${memberData.email}`,
                        action: () => {
                            // Navigate to member management or show member details
                            alert(`Member: ${memberData.name}`);
                        }
                    });
                });
            }
        }
    },

    // Render search results
    render: (results, query) => {
        const resultsContainer = document.getElementById('search-results');
        if (!resultsContainer) return;

        Search.selectedIndex = -1;

        if (results.length === 0) {
            resultsContainer.innerHTML = `
                <div class="search-no-results">
                    No results found for "${query}"
                </div>
            `;
            resultsContainer.classList.add('visible');
            Search.isOpen = true;
            return;
        }

        // Group results by type
        const grouped = results.reduce((acc, item) => {
            if (!acc[item.type]) acc[item.type] = [];
            acc[item.type].push(item);
            return acc;
        }, {});

        let html = '';

        // Render each category
        Object.keys(grouped).forEach(type => {
            const categoryName = type.charAt(0).toUpperCase() + type.slice(1) + 's';
            html += `<div class="search-category">${categoryName}</div>`;

            grouped[type].forEach((item, index) => {
                const highlightedTitle = Search.highlightMatch(item.title, query);
                const icon = Search.getIcon(item.type);

                html += `
                    <div class="search-result-item" onclick="Search.selectResultByItem(${results.indexOf(item)})">
                        <div class="search-result-icon">${icon}</div>
                        <div class="search-result-content">
                            <div class="search-result-title">${highlightedTitle}</div>
                            <div class="search-result-subtitle">${item.subtitle}</div>
                        </div>
                    </div>
                `;
            });
        });

        resultsContainer.innerHTML = html;
        resultsContainer.classList.add('visible');
        Search.isOpen = true;
    },

    // Highlight matched portions
    highlightMatch: (text, query) => {
        const index = text.toLowerCase().indexOf(query.toLowerCase());
        if (index >= 0) {
            const before = text.substring(0, index);
            const match = text.substring(index, index + query.length);
            const after = text.substring(index + query.length);
            return `${before}<span class="search-highlight">${match}</span>${after}`;
        }
        return text;
    },

    // Get icon for entity type
    getIcon: (type) => {
        const icons = {
            group: '👥',
            member: '👤',
            cycle: '🔄',
            payment: '💳'
        };
        return icons[type] || '📄';
    },

    // Select result by index
    selectResult: (index) => {
        if (index < 0 || index >= Search.searchData.length) return;

        const item = Search.searchData[index];
        if (item && typeof item.action === 'function') {
            item.action();
            Search.close();
        }
    },

    // Select result by item index in filtered results
    selectResultByItem: (index) => {
        const results = document.querySelectorAll('.search-result-item');
        if (index >= 0 && index < results.length) {
            results[index].click();
        }
    },

    // Close search results
    close: () => {
        const resultsContainer = document.getElementById('search-results');
        if (resultsContainer) {
            resultsContainer.classList.remove('visible');
        }
        Search.isOpen = false;
        Search.selectedIndex = -1;
    }
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    Search.init();
});
