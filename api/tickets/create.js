const { setCORS, requireAuth } = require('../_lib');

module.exports = async (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!requireAuth(req, res)) return;

    const TODAY  = new Date().toISOString().split('T')[0];
    const body   = req.body || {};
    const ticket = {
        id:              Date.now(),
        title:           body.title           || 'Untitled',
        creator_name:    'Current User',
        department_name: body.department_name || 'General',
        priority:        body.priority        || 'Medium',
        status:          'Open',
        created_at:      TODAY,
    };
    return res.status(200).json({ message: 'Ticket created', ticket_id: ticket.id, ticket });
};
