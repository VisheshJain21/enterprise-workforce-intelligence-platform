const { setCORS, requireAuth } = require('../_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (!requireAuth(req, res)) return;

    const reportId = `REP-${Date.now()}`;
    return res.status(200).json({
        message:      'Monthly attendance report generated successfully.',
        report_id:    reportId,
        download_url: `/api/reports/download/${reportId}`,
        notified:     'Admin group notified via Email (SMTP)',
        source:       'vercel-serverless'
    });
};
