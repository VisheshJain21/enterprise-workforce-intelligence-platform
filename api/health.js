const { setCORS } = require('./_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    return res.status(200).json({
        status:  'ok',
        service: 'nexus-api',
        version: '2.0.0',
        runtime: 'vercel-serverless',
        ts:      Date.now()
    });
};
