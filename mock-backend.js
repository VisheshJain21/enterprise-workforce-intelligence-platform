#!/usr/bin/env node
/**
 * Nexus Mock API Backend
 * ──────────────────────────────────────────────────────────────────────
 * A zero-dependency Node.js server that fully emulates all PHP REST API
 * endpoints. Use this when Docker / PHP is not available locally.
 *
 * Handles:
 *   POST /api/auth/login
 *   POST /api/auth/logout
 *   GET  /api/attendance/logs
 *   GET  /api/attendance/stats
 *   GET  /api/ai/insights
 *   POST /api/ai/chat
 *   GET  /api/tickets/list
 *   POST /api/tickets/create
 *   GET  /api/reports/generate
 *   GET  /api/health
 * ──────────────────────────────────────────────────────────────────────
 */

const http   = require('http');
const crypto = require('crypto');
const url    = require('url');

const PORT       = parseInt(process.env.MOCK_PORT || '8000', 10);
const JWT_SECRET = process.env.JWT_SECRET || 'nexus_dev_secret_key';

// ── Minimal JWT (built-in crypto only — no npm packages) ──────────────────────
function b64url(buf) {
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
function createJWT(payload) {
    const header  = b64url(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
    const body    = b64url(Buffer.from(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })));
    const sig     = b64url(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest());
    return `${header}.${body}.${sig}`;
}
function verifyJWT(token) {
    try {
        const [header, body, sig] = (token || '').split('.');
        const expected = b64url(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest());
        if (sig !== expected) return null;
        const payload = JSON.parse(Buffer.from(body, 'base64').toString());
        if (payload.exp < Math.floor(Date.now() / 1000)) return null;
        return payload;
    } catch { return null; }
}

// ── Demo data ─────────────────────────────────────────────────────────────────
const TODAY = new Date().toISOString().split('T')[0];
const YESTERDAY = new Date(Date.now() - 864e5).toISOString().split('T')[0];

const USERS = [
    { id: 1, name: 'System Admin',  email: 'admin@enterprise.com', password: 'admin123', role: 'Admin',    department_id: 1 },
    { id: 2, name: 'John Doe',      email: 'john@enterprise.com',  password: 'admin123', role: 'Manager',  department_id: 2 },
    { id: 3, name: 'Aarav Sharma',  email: 'aarav@enterprise.com', password: 'admin123', role: 'Employee', department_id: 1 },
    { id: 4, name: 'Neha Singh',    email: 'neha@enterprise.com',  password: 'admin123', role: 'Employee', department_id: 3 },
    { id: 5, name: 'Sarah Jenkins', email: 'sarah@enterprise.com', password: 'admin123', role: 'Employee', department_id: 2 },
    { id: 6, name: 'Michael Chen',  email: 'michael@enterprise.com',password:'admin123', role: 'Employee', department_id: 1 },
    { id: 7, name: 'Priya Patel',   email: 'priya@enterprise.com', password: 'admin123', role: 'Employee', department_id: 3 },
    { id: 8, name: 'Riya Kapoor',   email: 'riya@enterprise.com',  password: 'admin123', role: 'Employee', department_id: 4 },
];

const DEPARTMENTS = { 1: 'Engineering', 2: 'HR', 3: 'Finance', 4: 'Sales' };

let ATTENDANCE = [
    { id:1,  user_id:2, name:'John Doe',      department:'HR',          date:TODAY,     check_in:`${TODAY} 08:55:00`, check_out:`${TODAY} 17:30:00`, status:'Present' },
    { id:2,  user_id:3, name:'Aarav Sharma',  department:'Engineering', date:TODAY,     check_in:`${TODAY} 09:45:00`, check_out:null,                status:'Late'    },
    { id:3,  user_id:4, name:'Neha Singh',    department:'Finance',     date:TODAY,     check_in:null,                check_out:null,                status:'Absent'  },
    { id:4,  user_id:5, name:'Sarah Jenkins', department:'HR',          date:TODAY,     check_in:`${TODAY} 08:40:00`, check_out:`${TODAY} 17:00:00`, status:'Present' },
    { id:5,  user_id:6, name:'Michael Chen',  department:'Engineering', date:TODAY,     check_in:`${TODAY} 09:10:00`, check_out:null,                status:'Late'    },
    { id:6,  user_id:7, name:'Priya Patel',   department:'Finance',     date:TODAY,     check_in:`${TODAY} 08:50:00`, check_out:`${TODAY} 17:15:00`, status:'Present' },
    { id:7,  user_id:8, name:'Riya Kapoor',   department:'Sales',       date:TODAY,     check_in:`${TODAY} 08:30:00`, check_out:`${TODAY} 17:00:00`, status:'Present' },
    { id:8,  user_id:2, name:'John Doe',      department:'HR',          date:YESTERDAY, check_in:`${YESTERDAY} 08:50:00`, check_out:`${YESTERDAY} 17:10:00`, status:'Present' },
    { id:9,  user_id:3, name:'Aarav Sharma',  department:'Engineering', date:YESTERDAY, check_in:`${YESTERDAY} 09:00:00`, check_out:`${YESTERDAY} 17:00:00`, status:'Present' },
    { id:10, user_id:4, name:'Neha Singh',    department:'Finance',     date:YESTERDAY, check_in:`${YESTERDAY} 08:58:00`, check_out:`${YESTERDAY} 17:05:00`, status:'Present' },
];

let TICKETS = [
    { id:1, title:'VPN Access Issue',    creator_name:'John Doe',     department_name:'IT',   priority:'High',     status:'Open',        created_at:TODAY },
    { id:2, title:'Payroll Delay',       creator_name:'Neha Singh',   department_name:'HR',   priority:'Medium',   status:'In Progress', created_at:TODAY },
    { id:3, title:'Login Error',         creator_name:'Aarav Sharma', department_name:'Tech', priority:'High',     status:'Open',        created_at:TODAY },
    { id:4, title:'New Laptop Request',  creator_name:'Priya Patel',  department_name:'IT',   priority:'Medium',   status:'Open',        created_at:YESTERDAY },
    { id:5, title:'Leave Approval',      creator_name:'Sarah Jenkins',department_name:'HR',   priority:'Low',      status:'Closed',      created_at:YESTERDAY },
];

const AI_INSIGHTS = [
    '⚠️ <b>Absenteeism Alert:</b> Predicted absenteeism risk increased by 12% this week due to upcoming holiday. Recommend preemptive staff allocation.',
    '📈 <b>Engineering Stability:</b> Engineering department attendance remains highly stable at 94%. No intervention required.',
    '📉 <b>HR Late Entries:</b> HR team shows a 3% increase in late check-ins over the past 4 days. Consider a shift adjustment review.',
    '🏆 <b>Top Performers:</b> 5 employees in Sales show 0 late arrivals this quarter — standout consistency.',
    '💡 <b>Shift Optimization:</b> Shifting the morning standup by 15 min could reduce Engineering late arrivals by ~22%.',
    '📊 <b>Workforce Health:</b> Overall productivity at 88% across all departments, tracking above the quarterly average.',
];

const CHAT_REPLIES = {
    default: [
        'Based on current data, overall attendance is at 92% — above your 88% quarterly target. 📊',
        'Late arrivals are concentrated on Monday mornings. A flexible 9:30 AM start could reduce this by ~20%.',
        'Engineering has the best attendance record this quarter at 94%.',
        'Finance shows a slight uptick in absences on Fridays — worth investigating.',
        'Sales team absenteeism risk score: Medium. No immediate action required.',
        'Recommend reviewing HR shift schedule — 3 late entries recorded in the past 4 days.',
    ]
};
let chatReplyIdx = 0;

// ── CORS Headers ─────────────────────────────────────────────────────────────
function setCORS(res, origin) {
    const allowedOrigins = ['http://localhost:3000', 'http://localhost:8000', 'http://127.0.0.1:3000'];
    const isVercel  = /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin || '');
    const isRender  = /^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin || '');
    const isCustom  = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).includes(origin);
    if (allowedOrigins.includes(origin) || isVercel || isRender || isCustom) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    } else {
        res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, x-api-key');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Content-Type', 'application/json; charset=UTF-8');
}

// ── Response helpers ──────────────────────────────────────────────────────────
function send(res, status, data) {
    res.writeHead(status);
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try { resolve(JSON.parse(body || '{}')); }
            catch { resolve({}); }
        });
    });
}

function requireAuth(req, res) {
    const auth  = req.headers['authorization'] || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    const data  = verifyJWT(token);
    if (!data) {
        send(res, 401, { error: 'Unauthorized — invalid or expired token' });
        return null;
    }
    return data;
}

// ── Router ────────────────────────────────────────────────────────────────────
async function router(req, res) {
    const origin  = req.headers['origin'] || '';
    setCORS(res, origin);

    // Preflight
    if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

    const parsed   = url.parse(req.url);
    const parts    = parsed.pathname.replace(/^\//, '').split('/');
    // expected: api / endpoint / action
    const endpoint = parts[1] || '';
    const action   = parts[2] || '';
    const method   = req.method;

    console.log(`[API] ${method} /${endpoint}/${action}`);

    // ── Health ────────────────────────────────────────────────────────────────
    if (endpoint === 'health') {
        return send(res, 200, { status: 'ok', service: 'nexus-mock-api', ts: Date.now(), mode: 'demo' });
    }

    // ── Auth ──────────────────────────────────────────────────────────────────
    if (endpoint === 'auth') {
        if (method === 'POST' && action === 'login') {
            const body = await readBody(req);
            const user = USERS.find(u => u.email === body.email && u.password === body.password);
            if (!user) return send(res, 401, { error: 'Invalid email or password' });
            const token = createJWT({ id: user.id, name: user.name, email: user.email, role: user.role });
            return send(res, 200, {
                message: 'Login successful',
                token,
                user: { name: user.name, role: user.role }
            });
        }
        if (method === 'POST' && action === 'logout') {
            return send(res, 200, { message: 'Logged out' });
        }
        return send(res, 404, { error: 'Not found' });
    }

    // ── Attendance ────────────────────────────────────────────────────────────
    if (endpoint === 'attendance') {
        if (!requireAuth(req, res)) return;

        if (method === 'GET' && action === 'logs') {
            return send(res, 200, { logs: ATTENDANCE.slice().reverse(), source: 'mock' });
        }
        if (method === 'GET' && action === 'stats') {
            const todayLogs = ATTENDANCE.filter(l => l.date === TODAY);
            return send(res, 200, {
                stats: {
                    total_employees: USERS.filter(u => u.role !== 'Admin').length,
                    present_today:   todayLogs.filter(l => l.status === 'Present' || l.status === 'Late').length,
                    late_today:      todayLogs.filter(l => l.status === 'Late').length,
                },
                source: 'mock'
            });
        }
        if (method === 'POST' && action === 'scan') {
            const body = await readBody(req);
            return send(res, 200, { message: 'Scan processed (mock)', user: 'Demo User', result: { status: 'Checked In' } });
        }
        return send(res, 404, { error: 'Not found' });
    }

    // ── AI ────────────────────────────────────────────────────────────────────
    if (endpoint === 'ai') {
        if (!requireAuth(req, res)) return;

        if (method === 'GET' && action === 'insights') {
            const shuffled = AI_INSIGHTS.slice().sort(() => Math.random() - 0.5);
            return send(res, 200, { insights: shuffled.slice(0, 4).join('\n\n') });
        }
        if (method === 'POST' && action === 'chat') {
            const body  = await readBody(req);
            const msg   = (body.message || '').toLowerCase();
            let reply;
            if (msg.includes('late'))        reply = 'Late arrivals this week: 45 employees. Monday has the highest rate at 15%. A flex-start policy could help.';
            else if (msg.includes('absent'))  reply = 'Absence rate this week is 8%, up 12% from last week. Finance department shows the highest risk.';
            else if (msg.includes('engine')) reply = 'Engineering attendance is excellent at 94% — the best performing department this quarter.';
            else if (msg.includes('report')) reply = 'Monthly attendance report is ready. Go to the Reports section to download PDF or Excel.';
            else if (msg.includes('hr'))     reply = 'HR department shows 3 late arrivals in the past 4 days. Recommend a shift review meeting.';
            else {
                reply = CHAT_REPLIES.default[chatReplyIdx % CHAT_REPLIES.default.length];
                chatReplyIdx++;
            }
            return send(res, 200, { reply });
        }
        return send(res, 404, { error: 'Not found' });
    }

    // ── Tickets ───────────────────────────────────────────────────────────────
    if (endpoint === 'tickets') {
        if (!requireAuth(req, res)) return;

        if (method === 'GET' && action === 'list') {
            return send(res, 200, { tickets: TICKETS });
        }
        if (method === 'POST' && action === 'create') {
            const body   = await readBody(req);
            const ticket = {
                id:              TICKETS.length + 1,
                title:           body.title       || 'Untitled',
                creator_name:    'Current User',
                department_name: body.department_name || 'General',
                priority:        body.priority    || 'Medium',
                status:          'Open',
                created_at:      TODAY,
            };
            TICKETS.unshift(ticket);
            return send(res, 200, { message: 'Ticket created', ticket_id: ticket.id });
        }
        return send(res, 404, { error: 'Not found' });
    }

    // ── Reports ───────────────────────────────────────────────────────────────
    if (endpoint === 'reports') {
        if (!requireAuth(req, res)) return;

        if (method === 'GET' && action === 'generate') {
            const reportId = `REP-${Date.now()}`;
            return send(res, 200, {
                message:      'Monthly attendance report generated successfully.',
                report_id:    reportId,
                download_url: `/api/reports/download/${reportId}`,
                notified:     'Admin group notified via Email (SMTP)',
            });
        }
        return send(res, 404, { error: 'Not found' });
    }

    send(res, 404, { error: `Endpoint not found: /${endpoint}/${action}` });
}

// ── Start ─────────────────────────────────────────────────────────────────────
const server = http.createServer(router);

server.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║   🟢 Nexus Mock API Backend Ready             ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log(`║   http://localhost:${PORT}/api/health            ║`);
    console.log('║   Mode: Demo (no PHP / Docker needed)         ║');
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
    console.log('  Endpoints active:');
    console.log('  POST /api/auth/login');
    console.log('  GET  /api/attendance/logs');
    console.log('  GET  /api/ai/insights');
    console.log('  POST /api/ai/chat');
    console.log('  GET  /api/tickets/list');
    console.log('  GET  /api/reports/generate');
    console.log('  GET  /api/health');
    console.log('');
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`[mock-api] Port ${PORT} already in use. Run: kill $(lsof -ti:${PORT})`);
    } else {
        console.error('[mock-api] Error:', err.message);
    }
    process.exit(1);
});
