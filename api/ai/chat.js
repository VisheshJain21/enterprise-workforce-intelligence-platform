const { setCORS, requireAuth, CHAT_REPLIES } = require('../_lib');

let chatReplyIdx = 0;

module.exports = async (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!requireAuth(req, res)) return;

    const msg = ((req.body || {}).message || '').toLowerCase();
    let reply;

    if      (msg.includes('late'))   reply = CHAT_REPLIES.late;
    else if (msg.includes('absent')) reply = CHAT_REPLIES.absent;
    else if (msg.includes('engine')) reply = CHAT_REPLIES.engine;
    else if (msg.includes('report')) reply = CHAT_REPLIES.report;
    else if (msg.includes('hr'))     reply = CHAT_REPLIES.hr;
    else {
        reply = CHAT_REPLIES.default[chatReplyIdx % CHAT_REPLIES.default.length];
        chatReplyIdx++;
    }

    return res.status(200).json({ reply });
};
