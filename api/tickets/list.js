const { setCORS, requireAuth, TICKETS } = require('../_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (!requireAuth(req, res)) return;
    return res.status(200).json({ tickets: TICKETS, source: 'vercel-serverless' });
};
