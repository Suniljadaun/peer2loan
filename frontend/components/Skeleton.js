const Skeleton = {
    // Basic text line skeleton
    text: (width = '100%', height = '1rem', className = '') => {
        return `<div class="skeleton ${className}" style="width: ${width}; height: ${height};"></div>`;
    },

    // Circle skeleton (avatar)
    circle: (size = '2.5rem', className = '') => {
        return `<div class="skeleton rounded-full ${className}" style="width: ${size}; height: ${size};"></div>`;
    },

    // Rectangle skeleton (card/image)
    rect: (width = '100%', height = '200px', className = '') => {
        return `<div class="skeleton ${className}" style="width: ${width}; height: ${height};"></div>`;
    },

    // Card skeleton
    card: () => {
        return `
            <div class="card mb-4">
                <div class="flex items-center mb-4">
                    ${Skeleton.circle('3rem')}
                    <div class="ml-3 w-full">
                        ${Skeleton.text('40%', '1.2rem', 'mb-2')}
                        ${Skeleton.text('20%', '0.8rem')}
                    </div>
                </div>
                ${Skeleton.rect('100%', '120px', 'mb-4 rounded')}
                <div class="flex justify-between">
                    ${Skeleton.text('30%', '1rem')}
                    ${Skeleton.text('30%', '1rem')}
                </div>
            </div>
        `;
    },

    // Table row skeleton
    tableRow: (cols = 4) => {
        let cells = '';
        for (let i = 0; i < cols; i++) {
            cells += `<td class="p-4">${Skeleton.text('80%', '1rem')}</td>`;
        }
        return `<tr class="animate-pulse">${cells}</tr>`;
    }
};
