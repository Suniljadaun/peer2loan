// DataTable.js - Advanced Table Component with Virtualization
// Supports: sorting, filtering, row expansion, pagination, sticky headers, column freezing

const DataTable = {
    // Configuration and state
    instances: new Map(),

    // Create a new table instance
    create: (tableId, config) => {
        const defaultConfig = {
            columns: [],
            data: [],
            pageSize: 20,
            virtualized: false,
            stickyHeader: true,
            sortable: true,
            filterable: false,
            expandable: false,
            frozenColumns: 0,
            onSort: null,
            onFilter: null,
            onExpand: null,
            renderExpanded: null
        };

        const instance = {
            ...defaultConfig,
            ...config,
            tableId,
            currentPage: 1,
            sortBy: null,
            sortDirection: 'asc',
            filters: {},
            expandedRows: new Set()
        };

        DataTable.instances.set(tableId, instance);
        return instance;
    },

    // Render the table
    render: (tableId) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return '<div>Table not found</div>';

        const { columns, data, stickyHeader, frozenColumns, expandable } = instance;
        const processedData = DataTable._processData(instance);
        const paginatedData = DataTable._paginateData(instance, processedData);

        let tableClasses = 'data-table';
        if (stickyHeader) tableClasses += ' sticky-header';
        if (frozenColumns > 0) tableClasses += ' frozen-columns';

        let html = `
            <div class="data-table-wrapper" id="${tableId}-wrapper">
                ${instance.filterable ? DataTable._renderFilters(instance) : ''}
                <div class="data-table-container">
                    <table class="${tableClasses}" id="${tableId}" role="table" aria-label="${instance.ariaLabel || 'Data table'}">
                        ${DataTable._renderHeader(instance)}
                        ${DataTable._renderBody(instance, paginatedData)}
                    </table>
                </div>
                ${DataTable._renderPagination(instance, processedData)}
            </div>
        `;

        return html;
    },

    // Render table header
    _renderHeader: (instance) => {
        const { columns, sortable, sortBy, sortDirection, frozenColumns } = instance;

        let html = '<thead role="rowgroup"><tr role="row">';

        if (instance.expandable) {
            html += '<th class="expand-col" role="columnheader"></th>';
        }

        columns.forEach((col, idx) => {
            const isFrozen = idx < frozenColumns;
            const isSortable = sortable && col.sortable !== false;
            const isSorted = sortBy === col.key;

            let thClass = '';
            if (isFrozen) thClass += ' frozen-col';
            if (isSortable) thClass += ' sortable';
            if (isSorted) thClass += ` sorted-${sortDirection}`;

            const ariaSort = isSorted ? `aria-sort="${sortDirection === 'asc' ? 'ascending' : 'descending'}"` : '';

            html += `
                <th class="${thClass}" role="columnheader" ${ariaSort}
                    ${isSortable ? `onclick="DataTable.sort('${instance.tableId}', '${col.key}')" tabindex="0" onkeypress="if(event.key==='Enter') DataTable.sort('${instance.tableId}', '${col.key}')"` : ''}>
                    <div class="th-content">
                        <span>${col.label}</span>
                        ${isSortable ? `<span class="sort-indicator" aria-hidden="true">${isSorted ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}</span>` : ''}
                    </div>
                </th>
            `;
        });

        html += '</tr></thead>';
        return html;
    },

    // Render table body
    _renderBody: (instance, data) => {
        const { columns, expandable, frozenColumns, renderExpanded, expandedRows } = instance;

        let html = '<tbody role="rowgroup">';

        if (data.length === 0) {
            html += `
                <tr role="row">
                    <td colspan="${columns.length + (expandable ? 1 : 0)}" class="empty-state" role="cell">
                        No data available
                    </td>
                </tr>
            `;
        } else {
            data.forEach((row, rowIdx) => {
                const isExpanded = expandedRows.has(row.id || rowIdx);

                html += `<tr role="row" data-row-id="${row.id || rowIdx}" class="${isExpanded ? 'expanded' : ''}">`;

                if (expandable) {
                    html += `
                        <td class="expand-col" role="cell">
                            <button class="expand-btn" 
                                onclick="DataTable.toggleExpand('${instance.tableId}', '${row.id || rowIdx}')"
                                aria-expanded="${isExpanded}"
                                aria-label="${isExpanded ? 'Collapse' : 'Expand'} row">
                                ${isExpanded ? '▼' : '▶'}
                            </button>
                        </td>
                    `;
                }

                columns.forEach((col, colIdx) => {
                    const isFrozen = colIdx < frozenColumns;
                    const value = col.render ? col.render(row[col.key], row) : row[col.key];
                    const title = col.ellipsize ? String(row[col.key] || '') : '';

                    html += `
                        <td class="${isFrozen ? 'frozen-col' : ''} ${col.ellipsize ? 'ellipsize' : ''}" 
                            role="cell" 
                            ${title ? `title="${title}"` : ''}>
                            ${value}
                        </td>
                    `;
                });

                html += '</tr>';

                // Expanded row content
                if (isExpanded && renderExpanded) {
                    html += `
                        <tr class="expanded-content" role="row">
                            <td colspan="${columns.length + 1}" role="cell">
                                ${renderExpanded(row)}
                            </td>
                        </tr>
                    `;
                }
            });
        }

        html += '</tbody>';
        return html;
    },

    // Render filters
    _renderFilters: (instance) => {
        const { columns } = instance;

        let html = '<div class="table-filters" role="search">';

        columns.forEach(col => {
            if (col.filterable !== false) {
                html += `
                    <div class="filter-control">
                        <label for="filter-${col.key}">${col.label}</label>
                        <input type="text" 
                            id="filter-${col.key}" 
                            placeholder="Filter ${col.label}..."
                            oninput="DataTable.filter('${instance.tableId}', '${col.key}', this.value)"
                            aria-label="Filter by ${col.label}">
                    </div>
                `;
            }
        });

        html += '</div>';
        return html;
    },

    // Render pagination
    _renderPagination: (instance, allData) => {
        const { pageSize, currentPage } = instance;
        const totalPages = Math.ceil(allData.length / pageSize);

        if (totalPages <= 1) return '';

        let html = '<div class="table-pagination" role="navigation" aria-label="Table pagination">';

        html += `
            <button class="btn btn-sm" 
                onclick="DataTable.goToPage('${instance.tableId}', ${currentPage - 1})"
                ${currentPage === 1 ? 'disabled' : ''}
                aria-label="Previous page">
                ← Previous
            </button>
            <span class="page-info" aria-live="polite">
                Page ${currentPage} of ${totalPages}
            </span>
            <button class="btn btn-sm" 
                onclick="DataTable.goToPage('${instance.tableId}', ${currentPage + 1})"
                ${currentPage === totalPages ? 'disabled' : ''}
                aria-label="Next page">
                Next →
            </button>
        `;

        html += '</div>';
        return html;
    },

    // Process data (sorting, filtering)
    _processData: (instance) => {
        let data = [...instance.data];

        // Apply filters
        Object.keys(instance.filters).forEach(key => {
            const filterValue = instance.filters[key];
            if (filterValue) {
                data = data.filter(row => {
                    const value = String(row[key] || '').toLowerCase();
                    return value.includes(filterValue.toLowerCase());
                });
            }
        });

        // Apply sorting
        if (instance.sortBy) {
            data.sort((a, b) => {
                const aVal = a[instance.sortBy];
                const bVal = b[instance.sortBy];

                let comparison = 0;
                if (aVal < bVal) comparison = -1;
                if (aVal > bVal) comparison = 1;

                return instance.sortDirection === 'asc' ? comparison : -comparison;
            });
        }

        return data;
    },

    // Paginate data
    _paginateData: (instance, data) => {
        const { currentPage, pageSize } = instance;
        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        return data.slice(start, end);
    },

    // Public methods for interaction
    sort: (tableId, columnKey) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return;

        if (instance.sortBy === columnKey) {
            instance.sortDirection = instance.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            instance.sortBy = columnKey;
            instance.sortDirection = 'asc';
        }

        if (instance.onSort) {
            instance.onSort(columnKey, instance.sortDirection);
        }

        DataTable.refresh(tableId);
    },

    filter: (tableId, columnKey, value) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return;

        instance.filters[columnKey] = value;
        instance.currentPage = 1; // Reset to first page

        if (instance.onFilter) {
            instance.onFilter(instance.filters);
        }

        DataTable.refresh(tableId);
    },

    toggleExpand: (tableId, rowId) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return;

        if (instance.expandedRows.has(rowId)) {
            instance.expandedRows.delete(rowId);
        } else {
            instance.expandedRows.add(rowId);
        }

        if (instance.onExpand) {
            instance.onExpand(rowId, instance.expandedRows.has(rowId));
        }

        DataTable.refresh(tableId);
    },

    goToPage: (tableId, page) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return;

        const processedData = DataTable._processData(instance);
        const totalPages = Math.ceil(processedData.length / instance.pageSize);

        if (page >= 1 && page <= totalPages) {
            instance.currentPage = page;
            DataTable.refresh(tableId);
        }
    },

    refresh: (tableId) => {
        const wrapper = document.getElementById(`${tableId}-wrapper`);
        if (wrapper) {
            wrapper.innerHTML = DataTable.render(tableId).replace(`<div class="data-table-wrapper" id="${tableId}-wrapper">`, '').replace('</div>', '');
        }
    },

    // Update data
    updateData: (tableId, newData) => {
        const instance = DataTable.instances.get(tableId);
        if (!instance) return;

        instance.data = newData;
        DataTable.refresh(tableId);
    }
};
