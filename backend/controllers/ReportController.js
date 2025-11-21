const ReportService = require('../services/ReportService');

exports.downloadCSV = async (req, res) => {
    try {
        const csv = await ReportService.generateCSV(req.params.groupId);
        res.header('Content-Type', 'text/csv');
        res.attachment(`group-${req.params.groupId}-ledger.csv`);
        res.send(csv);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.downloadICal = async (req, res) => {
    try {
        const ical = await ReportService.generateICal(req.params.groupId);
        res.header('Content-Type', 'text/calendar');
        res.attachment(`group-${req.params.groupId}-schedule.ics`);
        res.send(ical);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getReport = async (req, res) => {
    try {
        const report = await ReportService.getSummaryReport(req.params.groupId);
        res.json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.downloadPDF = async (req, res) => {
    try {
        const pdfHtml = await ReportService.generatePDF(req.params.groupId);
        res.header('Content-Type', 'text/html'); // Serving HTML as PDF-ready view for now
        // res.attachment(`group-${req.params.groupId}-report.pdf`); // If it were real PDF
        res.send(pdfHtml);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.triggerWebhook = async (req, res) => {
    try {
        const { url } = req.body;
        const result = await ReportService.triggerWebhook(req.params.groupId, url);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.printView = async (req, res) => {
    // Returns a print-optimized HTML view
    // This is a simplified version. In a real app, this would render a nice template.
    try {
        const summary = await ReportService.generateGroupSummary(req.params.groupId);

        const html = `
            <html>
            <head>
                <title>Group Report - ${summary.groupName}</title>
                <style>
                    body { font-family: sans-serif; padding: 2rem; }
                    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                    .header { margin-bottom: 2rem; }
                    @media print { .no-print { display: none; } }
                </style>
            </head>
            <body onload="window.print()">
                <div class="header">
                    <h1>${summary.groupName} - Financial Report</h1>
                    <p>Generated on: ${new Date().toLocaleDateString()}</p>
                    <p>Total Collected: ₹${summary.totalCollected}</p>
                </div>

                <h2>Cycles</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Cycle</th>
                            <th>Status</th>
                            <th>Expected</th>
                            <th>Collected</th>
                        </tr>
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
        res.send(html);
    } catch (error) {
        res.status(500).send(error.message);
    }
};

exports.exportGroupData = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { type } = req.query; // 'payments', 'members', 'cycles'

        const Group = require('../models/Group');
        const Payment = require('../models/Payment');
        const Member = require('../models/Member');
        const Cycle = require('../models/Cycle');

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ error: 'Group not found' });

        let csvData = '';

        if (type === 'payments') {
            const payments = await Payment.find({ groupId })
                .populate('memberId', 'name email')
                .populate('cycleId', 'cycleNumber')
                .sort({ createdAt: -1 });

            csvData = 'Date,Member,Email,Cycle,Amount,Status,Reference,Method\n';
            payments.forEach(p => {
                const date = new Date(p.createdAt).toLocaleDateString();
                const member = p.memberId?.name || 'Unknown';
                const email = p.memberId?.email || '';
                const cycle = p.cycleId?.cycleNumber || '';
                csvData += `"${date}","${member}","${email}",${cycle},${p.amount},"${p.status}","${p.reference || ''}","${p.method || ''}"\n`;
            });
        } else if (type === 'members') {
            const members = await Member.find({ '_id': { $in: group.members } });

            csvData = 'Name,Email,Net Position,Total Contributed,Payouts Received,Penalties\n';
            members.forEach(m => {
                csvData += `"${m.name}","${m.email}",${m.netPosition || 0},${m.totalContributed || 0},${m.payoutsReceived?.length || 0},${m.penaltiesTotal || 0}\n`;
            });
        } else if (type === 'cycles') {
            const cycles = await Cycle.find({ groupId }).sort({ cycleNumber: 1 });

            csvData = 'Cycle Number,Status,Start Date,End Date,Expected Amount,Collected Amount,Payout Status\n';
            cycles.forEach(c => {
                const start = new Date(c.startDate).toLocaleDateString();
                const end = new Date(c.endDate).toLocaleDateString();
                csvData += `${c.cycleNumber},"${c.status}","${start}","${end}",${c.expectedPotAmount},${c.collectedAmount},"${c.payoutStatus}"\n`;
            });
        } else {
            return res.status(400).json({ error: 'Invalid export type. Use: payments, members, or cycles' });
        }

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${type}-${groupId}-${Date.now()}.csv"`);
        res.send(csvData);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
