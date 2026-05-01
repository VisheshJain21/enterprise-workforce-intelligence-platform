const { setCORS, requireAuth, ATTENDANCE, USERS } = require('../_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (!requireAuth(req, res)) return;

    const TODAY     = new Date().toISOString().split('T')[0];
    const todayLogs = ATTENDANCE.filter(l => l.date === TODAY);
    return res.status(200).json({
        stats: {
            total_employees: USERS.filter(u => u.role !== 'Admin').length,
            present_today:   todayLogs.filter(l => l.status === 'Present' || l.status === 'Late').length,
            late_today:      todayLogs.filter(l => l.status === 'Late').length,
        },
        source: 'vercel-serverless'
    });
};
