const { setCORS, requireAuth, AI_INSIGHTS } = require('../_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (!requireAuth(req, res)) return;

    const shuffled = [...AI_INSIGHTS].sort(() => Math.random() - 0.5);
    return res.status(200).json({ insights: shuffled.slice(0, 4).join('\n\n'), source: 'vercel-serverless' });
};
