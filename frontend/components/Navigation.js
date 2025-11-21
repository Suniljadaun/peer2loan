// Navigation.js - Advanced Navigation Component
// Handles side panels, breadcrumbs, and collapsible sections

const Navigation = {
    currentBreadcrumbs: [],

    // ========== Breadcrumb Management ==========
    updateBreadcrumbs: (crumbs) => {
        Navigation.currentBreadcrumbs = crumbs;
        const breadcrumbContainer = document.getElementById('breadcrumb-container');
        if (!breadcrumbContainer) return;

        const breadcrumbHTML = crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            if (isLast) {
                return `<span class="breadcrumb-item">${crumb.label}</span>`;
            } else {
                return `
                    <span class="breadcrumb-item">
                        <a href="#" onclick="app.navigate('${crumb.view}'); return false;">${crumb.label}</a>
                        <span class="breadcrumb-separator">›</span>
                    </span>
                `;
            }
        }).join('');

        breadcrumbContainer.innerHTML = `<nav class="breadcrumb">${breadcrumbHTML}</nav>`;
    },

    //========== Side Panel Management ==========
    openSidePanel: (content) => {
        const panel = document.getElementById('side-panel');
        const overlay = document.getElementById('side-panel-overlay');

        if (!panel || !overlay) {
            console.error('Side panel elements not found');
            return;
        }

        panel.innerHTML = `
            <div class="side-panel-header">
                <h3 class="modal-title">Details</h3>
                <button class="side-panel-close" onclick="Navigation.closeSidePanel()" aria-label="Close">×</button>
            </div>
            <div class="side-panel-content">
                ${content}
            </div>
        `;

        // Open panel and overlay with slight delay for animation
        setTimeout(() => {
            panel.classList.add('open');
            overlay.classList.add('visible');
        }, 10);

        // Close on overlay click
        overlay.onclick = Navigation.closeSidePanel;

        // Close on Escape key
        document.addEventListener('keydown', Navigation.handleEscape);
    },

    closeSidePanel: () => {
        const panel = document.getElementById('side-panel');
        const overlay = document.getElementById('side-panel-overlay');

        if (panel) panel.classList.remove('open');
        if (overlay) overlay.classList.remove('visible');

        document.removeEventListener('keydown', Navigation.handleEscape);
    },

    handleEscape: (e) => {
        if (e.key === 'Escape') {
            Navigation.closeSidePanel();
        }
    },

    // ========== Collapsible Sections ==========
    toggleSection: (sectionId) => {
        const section = document.getElementById(sectionId);
        if (!section) return;

        const content = section.querySelector('.collapsible-content');
        const isExpanded = section.classList.contains('expanded');

        if (isExpanded) {
            section.classList.remove('expanded');
            content.classList.remove('expanded');
            // Save collapsed state
            localStorage.setItem(`section-${sectionId}`, 'collapsed');
        } else {
            section.classList.add('expanded');
            content.classList.add('expanded');
            // Save expanded state  
            localStorage.setItem(`section-${sectionId}`, 'expanded');
        }
    },

    // Restore collapsed/expanded states from localStorage
    restoreSectionStates: () => {
        document.querySelectorAll('.collapsible').forEach(section => {
            const sectionId = section.id;
            const savedState = localStorage.getItem(`section-${sectionId}`);

            if (savedState === 'expanded') {
                section.classList.add('expanded');
                const content = section.querySelector('.collapsible-content');
                if (content) content.classList.add('expanded');
            }
        });
    },

    // ========== Drawer Management ==========
    openDrawer: (title, content) => {
        const drawer = document.getElementById('drawer');
        if (!drawer) {
            console.error('Drawer element not found');
            return;
        }

        drawer.innerHTML = `
            <div class="drawer-header">
                <h2 class="drawer-title">${title}</h2>
                <button class="side-panel-close" onclick="Navigation.closeDrawer()" aria-label="Close">×</button>
            </div>
            <div class="drawer-content">
                ${content}
              </div>
        `;

        setTimeout(() => drawer.classList.add('open'), 10);

        // Create and show overlay
        const overlay = document.createElement('div');
        overlay.className = 'modal-backdrop';
        overlay.id = 'drawer-overlay';
        overlay.style.zIndex = '1000';
        overlay.onclick = Navigation.closeDrawer;
        document.body.appendChild(overlay);

        document.addEventListener('keydown', Navigation.handleDrawerEscape);
    },

    closeDrawer: () => {
        const drawer = document.getElementById('drawer');
        const overlay = document.getElementById('drawer-overlay');

        if (drawer) drawer.classList.remove('open');
        if (overlay) overlay.remove();

        document.removeEventListener('keydown', Navigation.handleDrawerEscape);
    },

    handleDrawerEscape: (e) => {
        if (e.key === 'Escape') {
            Navigation.closeDrawer();
        }
    },

    // ========== Progressive Disclosure for Tables ==========
    toggleTableRow: (rowId) => {
        const row = document.getElementById(rowId);
        if (!row) return;

        const detailRow = document.getElementById(`${rowId}-detail`);
        if (!detailRow) return;

        const isExpanded = row.classList.contains('expanded');
        const detailContent = detailRow.querySelector('.detail-content');

        if (isExpanded) {
            row.classList.remove('expanded');
            detailContent.classList.remove('expanded');
        } else {
            row.classList.add('expanded');
            detailContent.classList.add('expanded');
        }
    },

    // ========== Render Collapsible Section ==========
    renderCollapsible: (id, title, content, defaultExpanded = false) => {
        const expandedClass = defaultExpanded ? 'expanded' : '';
        return `
            <div class="collapsible ${expandedClass}" id="${id}">
                <div class="collapsible-header" onclick="Navigation.toggleSection('${id}')">
                    <h4 class="collapsible-title">${title}</h4>
                    <span class="collapsible-icon">▼</span>
                </div>
                <div class="collapsible-content ${expandedClass}">
                    <div class="collapsible-body">
                        ${content}
                    </div>
                </div>
            </div>
        `;
    },
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    Navigation.restoreSectionStates();
});
