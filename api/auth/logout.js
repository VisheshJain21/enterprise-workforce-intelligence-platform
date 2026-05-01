const { setCORS } = require('../_lib');

module.exports = (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    return res.status(200).json({ message: 'Logged out successfully' });
};
