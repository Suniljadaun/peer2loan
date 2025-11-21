// Toast.js - Toast Notification System
// Provides non-intrusive notifications with auto-dismiss and accessibility

const Toast = {
    container: null,
    toasts: [],

    // Initialize the toast container
    init: () => {
        if (!Toast.container) {
            Toast.container = document.createElement('div');
            Toast.container.id = 'toast-container';
            Toast.container.className = 'toast-container';
            Toast.container.setAttribute('role', 'region');
            Toast.container.setAttribute('aria-label', 'Notifications');
            Toast.container.setAttribute('aria-live', 'polite');
            document.body.appendChild(Toast.container);
        }
    },

    // Show a toast notification
    show: (message, type = 'info', duration = 4000) => {
        Toast.init();

        const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const toast = {
            id,
            message,
            type,
            duration
        };

        Toast.toasts.push(toast);

        const toastEl = document.createElement('div');
        toastEl.id = id;
        toastEl.className = `toast toast-${type}`;
        toastEl.setAttribute('role', 'alert');
        toastEl.setAttribute('aria-atomic', 'true');

        const icon = Toast._getIcon(type);

        toastEl.innerHTML = `
            <div class="toast-content">
                <span class="toast-icon" aria-hidden="true">${icon}</span>
                <span class="toast-message">${message}</span>
            </div>
            <button class="toast-close" 
                onclick="Toast.dismiss('${id}')" 
                aria-label="Close notification">
                ×
            </button>
        `;

        Toast.container.appendChild(toastEl);

        // Trigger animation
        setTimeout(() => toastEl.classList.add('show'), 10);

        // Auto-dismiss
        if (duration > 0) {
            setTimeout(() => Toast.dismiss(id), duration);
        }

        return id;
    },

    // Get icon for toast type
    _getIcon: (type) => {
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };
        return icons[type] || icons.info;
    },

    // Dismiss a toast
    dismiss: (id) => {
        const toastEl = document.getElementById(id);
        if (toastEl) {
            toastEl.classList.remove('show');
            toastEl.classList.add('hide');

            setTimeout(() => {
                if (toastEl.parentNode) {
                    toastEl.parentNode.removeChild(toastEl);
                }
                Toast.toasts = Toast.toasts.filter(t => t.id !== id);
            }, 300);
        }
    },

    // Clear all toasts
    clearAll: () => {
        Toast.toasts.forEach(toast => Toast.dismiss(toast.id));
    },

    // Convenience methods
    success: (message, duration) => Toast.show(message, 'success', duration),
    error: (message, duration) => Toast.show(message, 'error', duration),
    warning: (message, duration) => Toast.show(message, 'warning', duration),
    info: (message, duration) => Toast.show(message, 'info', duration)
};

// Attach to app if available
if (typeof app !== 'undefined') {
    app.showToast = Toast.show;
    app.toast = Toast;
}
