/**
 * api/_lib.js — Shared utilities for all Nexus serverless functions
 * Vercel requires each file in /api to be a self-contained function,
 * but they can all import from this shared helper.
 */

const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'nexus_vercel_dev_secret';

// ── Minimal JWT (no npm deps) ───────────────────────────────────────────────
function b64url(buf) {
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
function createJWT(payload) {
    const header = b64url(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
    const body   = b64url(Buffer.from(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 * 24 })));
    const sig    = b64url(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest());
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

// ── CORS helper ─────────────────────────────────────────────────────────────
function setCORS(req, res) {
    const origin = req.headers['origin'] || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
}

// ── Auth guard ──────────────────────────────────────────────────────────────
function requireAuth(req, res) {
    // Accept demo token for offline-first UX
    const auth  = req.headers['authorization'] || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    if (token === 'demo-token') return { id: 0, name: 'Demo User', role: 'Admin' };
    const data = verifyJWT(token);
    if (!data) {
        res.status(401).json({ error: 'Unauthorized — invalid or expired token' });
        return null;
    }
    return data;
}

// ── Demo data (shared across all endpoints) ─────────────────────────────────
const TODAY     = new Date().toISOString().split('T')[0];
const YESTERDAY = new Date(Date.now() - 864e5).toISOString().split('T')[0];

const USERS = [
    { id: 1, name: 'System Admin',   email: 'admin@enterprise.com',   password: 'admin123',   role: 'Admin',    department_id: 1 },
    { id: 2, name: 'John Doe',       email: 'john@enterprise.com',    password: 'admin123',   role: 'Manager',  department_id: 2 },
    { id: 3, name: 'Aarav Sharma',   email: 'aarav@enterprise.com',   password: 'admin123',   role: 'Employee', department_id: 1 },
    { id: 4, name: 'Neha Singh',     email: 'neha@enterprise.com',    password: 'admin123',   role: 'Employee', department_id: 3 },
    { id: 5, name: 'Sarah Jenkins',  email: 'sarah@enterprise.com',   password: 'admin123',   role: 'Employee', department_id: 2 },
    { id: 6, name: 'Michael Chen',   email: 'michael@enterprise.com', password: 'admin123',   role: 'Employee', department_id: 1 },
    { id: 7, name: 'Priya Patel',    email: 'priya@enterprise.com',   password: 'admin123',   role: 'Employee', department_id: 3 },
    { id: 8, name: 'Riya Kapoor',    email: 'riya@enterprise.com',    password: 'admin123',   role: 'Employee', department_id: 4 },
];

const ATTENDANCE = [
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

const TICKETS = [
    { id:1, title:'VPN Access Issue',   creator_name:'John Doe',      department_name:'IT',   priority:'High',   status:'Open',        created_at:TODAY },
    { id:2, title:'Payroll Delay',      creator_name:'Neha Singh',    department_name:'HR',   priority:'Medium', status:'In Progress', created_at:TODAY },
    { id:3, title:'Login Error',        creator_name:'Aarav Sharma',  department_name:'Tech', priority:'High',   status:'Open',        created_at:TODAY },
    { id:4, title:'New Laptop Request', creator_name:'Priya Patel',   department_name:'IT',   priority:'Medium', status:'Open',        created_at:YESTERDAY },
    { id:5, title:'Leave Approval',     creator_name:'Sarah Jenkins', department_name:'HR',   priority:'Low',    status:'Closed',      created_at:YESTERDAY },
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
    late:    'Late arrivals this week: 45 employees. Monday has the highest rate at 15%. A flex-start policy could help.',
    absent:  'Absence rate this week is 8%, up 12% from last week. Finance department shows the highest risk.',
    engine:  'Engineering attendance is excellent at 94% — the best performing department this quarter.',
    report:  'Monthly attendance report is ready. Go to the Reports section to download PDF or Excel.',
    hr:      'HR department shows 3 late arrivals in the past 4 days. Recommend a shift review meeting.',
    default: [
        'Based on current data, overall attendance is at 92% — above your 88% quarterly target. 📊',
        'Late arrivals are concentrated on Monday mornings. A flexible 9:30 AM start could reduce this by ~20%.',
        'Engineering has the best attendance record this quarter at 94%.',
        'Finance shows a slight uptick in absences on Fridays — worth investigating.',
        'Sales team absenteeism risk score: Medium. No immediate action required.',
        'Recommend reviewing HR shift schedule — 3 late entries recorded in the past 4 days.',
    ]
};

module.exports = { setCORS, createJWT, verifyJWT, requireAuth, USERS, ATTENDANCE, TICKETS, AI_INSIGHTS, CHAT_REPLIES };
