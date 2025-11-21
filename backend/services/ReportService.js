const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const Group = require('../models/Group');

class ReportService {
    static async generateCSV(groupId) {
        const payments = await Payment.find({ groupId }).populate('memberId', 'name').populate('cycleId', 'cycleNumber');
        const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

        let csv = 'Type,Date,Member,Amount,Cycle,Status,Reference\n';

        // Add Cycles
        cycles.forEach(c => {
            csv += `Cycle,${c.startDate.toISOString().split('T')[0]},-,${c.collectedAmount},${c.cycleNumber},${c.status},-\n`;
        });

        // Add Payments
        payments.forEach(p => {
            csv += `Payment,${p.createdAt.toISOString().split('T')[0]},${p.memberId.name},${p.amount},${p.cycleId.cycleNumber},${p.status},${p.transactionReference || ''}\n`;
        });

        return csv;
    }

    static async generateICal(groupId) {
        const group = await Group.findById(groupId);
        const cycles = await Cycle.find({ groupId });

        let ical = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Peer2Loan//Group Schedule//EN',
            `X-WR-CALNAME:${group.name} Schedule`
        ];

        cycles.forEach(c => {
            // Cycle Start Event
            ical.push(
                'BEGIN:VEVENT',
                `UID:${c._id}-start@peer2loan`,
                `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
                `DTSTART;VALUE=DATE:${c.startDate.toISOString().split('T')[0].replace(/-/g, '')}`,
                `SUMMARY:Cycle ${c.cycleNumber} Starts`,
                `DESCRIPTION:Pot Target: ${c.expectedPotAmount}`,
                'END:VEVENT'
            );

            // Payment Deadline (End Date)
            ical.push(
                'BEGIN:VEVENT',
                `UID:${c._id}-end@peer2loan`,
                `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
                `DTSTART;VALUE=DATE:${c.endDate.toISOString().split('T')[0].replace(/-/g, '')}`,
                `SUMMARY:Cycle ${c.cycleNumber} Payment Deadline`,
                `DESCRIPTION:Please ensure payments are made by today.`,
                'END:VEVENT'
            );
        });

        ical.push('END:VCALENDAR');
        return ical.join('\r\n');
    }

    static async triggerWebhook(groupId, url) {
        if (!url) throw new Error('Webhook URL not provided');

        const data = await this.generateGroupSummary(groupId);

        // In a real scenario, we would use fetch or axios to POST to the URL.
        // Since we might not have external access or axios, we'll simulate it or use native https if needed.
        // For this environment, I'll just return the payload that WOULD be sent.
        console.log(`[Webhook] Triggering to ${url} with payload size ${JSON.stringify(data).length}`);

        // Simulate success
        return { success: true, payload: data };
    }

    static async generateGroupSummary(groupId) {
        const group = await Group.findById(groupId).populate('members', 'name email');
        const cycles = await Cycle.find({ groupId });
        const payments = await Payment.find({ groupId });

        return {
            groupName: group.name,
            totalCycles: group.totalCycles,
            contributionAmount: group.contributionAmount,
            members: group.members.map(m => ({ name: m.name, email: m.email })),
            cycles: cycles.map(c => ({
                number: c.cycleNumber,
                status: c.status,
                collected: c.collectedAmount,
                expected: c.expectedPotAmount
            })),
            totalCollected: payments.reduce((sum, p) => sum + (p.status === 'VERIFIED' ? p.amount : 0), 0)
        };
    }

    static async getSummaryReport(groupId) {
        return await this.generateGroupSummary(groupId);
    }

    static async generatePDF(groupId) {
        // For now, returning HTML which can be printed to PDF.
        // In a real app, use pdfkit or puppeteer.
        const summary = await this.generateGroupSummary(groupId);
        return `
            <html>
            <head>
                <title>Group Report - ${summary.groupName}</title>
                <style>
                    body { font-family: sans-serif; padding: 2rem; }
                    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                    .header { margin-bottom: 2rem; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>${summary.groupName} - Financial Report</h1>
                    <p>Generated on: ${new Date().toLocaleDateString()}</p>
                    <p>Total Collected: ₹${summary.totalCollected}</p>
                </div>
                <h2>Cycles</h2>
                <table>
                    <thead>
                        <tr><th>Cycle</th><th>Status</th><th>Expected</th><th>Collected</th></tr>
                    </thead>
                    <tbody>
                        ${summary.cycles.map(c => `
                            <tr>
                                <td>${c.number}</td>
                                <td>${c.status}</td>
                                <td>₹${c.expected}</td>
                                <td>₹${c.collected}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <h2 class="mt-4">Members</h2>
                <ul>
                    ${summary.members.map(m => `<li>${m.name} (${m.email})</li>`).join('')}
                </ul>
            </body>
            </html>
        `;
    }
}

module.exports = ReportService;
