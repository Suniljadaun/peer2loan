// Charts.js - Data Visualization Component Library
// Pure SVG charting system for financial dashboards

const Charts = {
    // ========== SVG Utilities ==========

    createSVG: (width, height, viewBox = null) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
        if (viewBox) svg.setAttribute('viewBox', viewBox);
        svg.classList.add('chart-svg');
        return svg;
    },

    createElement: (type, attrs = {}) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', type);
        Object.keys(attrs).forEach(key => {
            el.setAttribute(key, attrs[key]);
        });
        return el;
    },

    // ========== Time-Series Line Chart ==========

    lineChart: (data, options = {}) => {
        const {
            width = 600,
            height = 300,
            smooth = true,
            color = 'hsl(38, 35%, 58%)', // Gold
            gridlines = true,
            showTooltip = true,
            xKey = 'date',
            yKey = 'value',
            responsive = true
        } = options;

        if (!data || data.length === 0) {
            return '<div class="chart-empty">No data available</div>';
        }

        const padding = { top: 20, right: 20, bottom: 40, left: 50 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        // Extract values
        const xValues = data.map(d => d[xKey]);
        const yValues = data.map(d => parseFloat(d[yKey]) || 0);

        const minY = Math.min(...yValues);
        const maxY = Math.max(...yValues);
        const yRange = maxY - minY || 1;

        // Create SVG
        const viewBox = responsive ? `0 0 ${width} ${height}` : null;
        const svg = responsive ?
            `<svg viewBox="0 0 ${width} ${height}" class="chart-svg">` :
            `<svg width="${width}" height="${height}" class="chart-svg">`;

        let html = svg;

        // Gridlines
        if (gridlines) {
            for (let i = 0; i <= 5; i++) {
                const y = padding.top + (chartHeight / 5) * i;
                html += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" 
                    stroke="hsl(220, 13%, 91%)" stroke-width="1" opacity="0.5"/>`;

                // Y-axis labels
                const value = maxY - (yRange / 5) * i;
                html += `<text x="${padding.left - 10}" y="${y + 5}" 
                    text-anchor="end" font-size="11" fill="hsl(220, 13%, 60%)">
                    ${Charts.formatNumber(value)}
                </text>`;
            }
        }

        // Calculate points
        const points = data.map((d, i) => {
            const x = padding.left + (chartWidth / (data.length - 1)) * i;
            const y = padding.top + chartHeight - ((yValues[i] - minY) / yRange) * chartHeight;
            return { x, y, data: d };
        });

        // Draw line path
        let path = '';
        if (smooth && points.length > 2) {
            // Smoothed Bezier curve
            path = `M ${points[0].x},${points[0].y}`;
            for (let i = 0; i < points.length - 1; i++) {
                const current = points[i];
                const next = points[i + 1];
                const midX = (current.x + next.x) / 2;
                path += ` Q ${current.x},${current.y} ${midX},${(current.y + next.y) / 2}`;
                if (i === points.length - 2) {
                    path += ` Q ${next.x},${next.y} ${next.x},${next.y}`;
                }
            }
        } else {
            // Straight lines
            path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ');
        }

        html += `<path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;

        // Draw points
        points.forEach((p, i) => {
            html += `<circle cx="${p.x}" cy="${p.y}" r="4" fill="${color}" class="chart-point" 
                data-index="${i}" data-value="${yValues[i]}" data-label="${xValues[i]}"/>`;
        });

        // X-axis labels
        const labelStep = Math.ceil(data.length / 8); // Show max 8 labels
        data.forEach((d, i) => {
            if (i % labelStep === 0 || i === data.length - 1) {
                const x = points[i].x;
                const label = Charts.formatDate(d[xKey]);
                html += `<text x="${x}" y="${height - 10}" 
                    text-anchor="middle" font-size="10" fill="hsl(220, 13%, 60%)">
                    ${label}
                </text>`;
            }
        });

        // Axes
        html += `<line x1="${padding.left}" y1="${padding.top}" 
            x2="${padding.left}" y2="${height - padding.bottom}" 
            stroke="hsl(220, 13%, 75%)" stroke-width="1"/>`;
        html += `<line x1="${padding.left}" y1="${height - padding.bottom}" 
            x2="${width - padding.right}" y2="${height - padding.bottom}" 
            stroke="hsl(220, 13%, 75%)" stroke-width="1"/>`;

        html += '</svg>';

        return `<div class="chart-container" data-chart-type="line">${html}</div>`;
    },

    // ========== Sparkline (Mini Trend Chart) ==========

    sparkline: (data, options = {}) => {
        const {
            width = 48,
            height = 16,
            showTrend = true,
            trendPosition = 'right'
        } = options;

        if (!data || data.length < 2) {
            return '<span class="sparkline"></span>';
        }

        const values = data.map(d => typeof d === 'number' ? d : d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const range = max - min || 1;

        // Calculate trend
        const first = values[0];
        const last = values[values.length - 1];
        const trend = last > first ? 'up' : last < first ? 'down' : 'flat';
        const trendColor = trend === 'up' ? 'var(--color-success-500)' :
            trend === 'down' ? 'var(--color-error-500)' :
                'var(--theme-text-muted)';
        const trendIcon = trend === 'up' ? '↗' : trend === 'down' ? '↘' : '→';

        // Generate path
        const points = values.map((v, i) => {
            const x = (width / (values.length - 1)) * i;
            const y = height - ((v - min) / range) * height;
            return `${x},${y}`;
        }).join(' ');

        const svg = `
            <svg width="${width}" height="${height}" class="sparkline" style="display: inline-block; vertical-align: middle;">
                <polyline points="${points}" fill="none" stroke="${trendColor}" stroke-width="1.5"/>
            </svg>
        `;

        const trendSpan = showTrend ?
            `<span class="sparkline-trend trend-${trend}" style="color: ${trendColor};">${trendIcon}</span>` : '';

        return trendPosition === 'right' ? svg + trendSpan : trendSpan + svg;
    },

    // ========== Bar Microchart (Inline Progress) ==========

    barMicrochart: (value, max, options = {}) => {
        const {
            width = 100,
            height = 12,
            showPercentage = false,
            semanticColor = true
        } = options;

        const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

        let fillColor = 'var(--color-gold)'; // Gold default
        if (semanticColor) {
            if (percentage < 50) fillColor = 'var(--color-error-500)'; // Red
            else if (percentage < 80) fillColor = 'var(--color-warning-500)'; // Yellow/orange
            else fillColor = 'var(--color-success-500)'; // Green
        }

        const html = `
            <div class="microchart" style="width: ${width}px; height: ${height}px;">
                <div class="microchart-fill" style="width: ${percentage}%; background: ${fillColor};"></div>
            </div>
            ${showPercentage ? `<span style="font-size: 0.75rem; margin-left: 4px;">${Math.round(percentage)}%</span>` : ''}
        `;

        return html;
    },

    // ========== Radial Progress Graph ==========

    radialProgress: (percentage, options = {}) => {
        const {
            size = 64,
            strokeWidth = 8,
            semanticColor = true,
            showPercentage = true,
            animated = true
        } = options;

        percentage = Math.min(Math.max(percentage, 0), 100);

        const radius = (size - strokeWidth) / 2;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference * (1 - percentage / 100);

        let strokeColor = 'var(--color-gold)'; // Gold default
        if (semanticColor) {
            if (percentage < 50) strokeColor = 'var(--color-error-500)'; // Red
            else if (percentage < 80) strokeColor = 'var(--color-warning-500)'; // Orange
            else strokeColor = 'var(--color-success-500)'; // Green
        }

        const html = `
            <div class="radial-progress" style="width: ${size}px; height: ${size}px; position: relative;">
                <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
                    <!-- Background circle -->
                    <circle cx="${size / 2}" cy="${size / 2}" r="${radius}"
                        stroke="var(--theme-bg-tertiary)" stroke-width="${strokeWidth}" fill="none"/>
                    <!-- Progress circle -->
                    <circle cx="${size / 2}" cy="${size / 2}" r="${radius}"
                        stroke="${strokeColor}" stroke-width="${strokeWidth}" fill="none"
                        stroke-dasharray="${circumference}"
                        stroke-dashoffset="${offset}"
                        stroke-linecap="round"
                        transform="rotate(-90 ${size / 2} ${size / 2})"
                        ${animated ? `style="transition: stroke-dashoffset 0.8s ease;"` : ''}/>
                </svg>
                ${showPercentage ? `
                    <div class="radial-progress-text" style="font-size: ${size / 4}px; color: var(--theme-text);">
                        ${Math.round(percentage)}%
                    </div>
                ` : ''}
            </div>
        `;

        return html;
    },

    // ========== Status Indicator (Semantic Colored Dot + Text) ==========

    statusIndicator: (status, options = {}) => {
        const { showDot = true, showText = true } = options;

        const statusConfig = {
            'success': { color: 'var(--color-success-500)', label: 'Success' },
            'warning': { color: 'var(--color-warning-500)', label: 'Warning' },
            'danger': { color: 'var(--color-error-500)', label: 'Danger' },
            'info': { color: 'var(--color-info-500)', label: 'Info' },
            'active': { color: 'var(--color-success-500)', label: 'Active' },
            'pending': { color: 'var(--color-warning-500)', label: 'Pending' },
            'completed': { color: 'var(--color-success-500)', label: 'Completed' },
            'failed': { color: 'var(--color-error-500)', label: 'Failed' }
        };

        const config = statusConfig[status.toLowerCase()] || statusConfig['info'];

        return `
            <span class="status-indicator">
                ${showDot ? `<span class="status-dot" style="background: ${config.color};"></span>` : ''}
                ${showText ? `<span class="status-text" style="color: ${config.color};">${config.label}</span>` : ''}
            </span>
        `;
    },

    // ========== Entity Relationship Diagram ==========

    entityDiagram: (groupData, options = {}) => {
        const {
            width = 400,
            height = 300
        } = options;

        const centerX = width / 2;
        const centerY = height / 2;
        const radius = 80;

        // Group in center
        const memberCount = groupData.members?.length || 0;
        const angleStep = (2 * Math.PI) / Math.max(memberCount, 1);

        let html = `<svg width="${width}" height="${height}" class="entity-diagram">`;

        // Draw connections first (so they're behind nodes)
        if (groupData.members) {
            groupData.members.forEach((member, i) => {
                const angle = angleStep * i - Math.PI / 2;
                const x = centerX + radius * Math.cos(angle);
                const y = centerY + radius * Math.sin(angle);
                html += `<line x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}" 
                    stroke="var(--color-gold)" stroke-width="2" opacity="0.3"/>`;
            });
        }

        // Draw center group node
        html += `<circle cx="${centerX}" cy="${centerY}" r="30" 
            fill="var(--color-gold)" opacity="0.2" stroke="var(--color-gold)" stroke-width="2"/>`;
        html += `<text x="${centerX}" y="${centerY}" text-anchor="middle" 
            font-size="12" font-weight="600" fill="var(--theme-text)">Group</text>`;

        // Draw member nodes
        if (groupData.members) {
            groupData.members.forEach((member, i) => {
                const angle = angleStep * i - Math.PI / 2;
                const x = centerX + radius * Math.cos(angle);
                const y = centerY + radius * Math.sin(angle);

                const isAdmin = member.role === 'admin';
                const nodeColor = isAdmin ? 'var(--color-warning-500)' : 'var(--color-info-500)';

                html += `<circle cx="${x}" cy="${y}" r="20" 
                    fill="${nodeColor}" opacity="0.2" stroke="${nodeColor}" stroke-width="2"/>`;
                html += `<text x="${x}" y="${y + 4}" text-anchor="middle" 
                    font-size="10" fill="var(--theme-text)">${isAdmin ? '👑' : '👤'}</text>`;
            });
        }

        html += '</svg>';
        return html;
    },

    // ========== Utility Functions ==========

    formatNumber: (num) => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toFixed(0);
    },

    formatDate: (dateStr) => {
        const date = new Date(dateStr);
        if (isNaN(date)) return dateStr;

        const month = date.toLocaleString('default', { month: 'short' });
        const day = date.getDate();
        return `${month} ${day}`;
    },

    formatCurrency: (amount) => {
        return `₹${amount.toLocaleString('en-IN')}`;
    }
};
