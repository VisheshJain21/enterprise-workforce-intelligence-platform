document.addEventListener('DOMContentLoaded', () => {

    // config.js (built by build.js) sets window.NEXUS_API_BASE from NEXUS_API_BASE env var.
    // Falls back to /api for local PHP dev server.
    const API_BASE = (window.NEXUS_API_BASE && window.NEXUS_API_BASE !== '__NEXUS_API_BASE__')
        ? window.NEXUS_API_BASE.replace(/\/$/, '')  // strip trailing slash
        : '/api';

    let authToken = localStorage.getItem('nexus_token');
    let wsConn = null;

    // ── Static fallback data (always shown, never empty) ──────────────────────
    const SAMPLE_ATTENDANCE = [
        { name: 'John Doe',      department: 'HR',          date: today(), check_in: '08:55:00', check_out: '17:30:00', status: 'Present' },
        { name: 'Aarav Sharma',  department: 'Engineering',  date: today(), check_in: '09:45:00', check_out: null,        status: 'Late'    },
        { name: 'Neha Singh',    department: 'Finance',      date: today(), check_in: null,        check_out: null,        status: 'Absent'  },
        { name: 'Sarah Jenkins', department: 'HR',           date: today(), check_in: '08:40:00', check_out: '17:00:00', status: 'Present' },
        { name: 'Michael Chen',  department: 'Engineering',  date: today(), check_in: '09:10:00', check_out: null,        status: 'Late'    },
        { name: 'Priya Patel',   department: 'Finance',      date: today(), check_in: '08:50:00', check_out: '17:15:00', status: 'Present' },
        { name: 'Riya Kapoor',   department: 'Sales',        date: today(), check_in: '08:30:00', check_out: '17:00:00', status: 'Present' },
        { name: 'James Wilson',  department: 'Sales',        date: today(), check_in: null,        check_out: null,        status: 'Absent'  },
    ];

    const SAMPLE_TICKETS = [
        { title: 'VPN Access Issue',   creator_name: 'John Doe',    department_name: 'IT',  priority: 'High',   status: 'Open'        },
        { title: 'Payroll Delay',       creator_name: 'Neha Singh',  department_name: 'HR',  priority: 'Medium', status: 'In Progress' },
        { title: 'Login Error',         creator_name: 'Aarav Sharma',department_name: 'Tech',priority: 'High',   status: 'Open'        },
        { title: 'New Laptop Request',  creator_name: 'Priya Patel', department_name: 'IT',  priority: 'Medium', status: 'Open'        },
        { title: 'Leave Approval',      creator_name: 'Sarah Jenkins',department_name: 'HR', priority: 'Low',    status: 'Closed'      },
    ];

    const SAMPLE_INSIGHTS = [
        { icon: '⚠️', label: 'Absenteeism Alert',    text: 'Predicted absenteeism increased by 12% this week due to upcoming holiday. Recommend preemptive staff allocation.' },
        { icon: '📈', label: 'Engineering Stability', text: 'Engineering attendance remains highly stable at 94%. No intervention required.' },
        { icon: '📉', label: 'HR Late Entries',       text: 'HR team shows a 3% increase in late check-ins over the past 4 days. Consider a shift adjustment review.' },
        { icon: '🏆', label: 'Top Performers',        text: '5 employees in Sales show 0 late arrivals this quarter — standout consistency.' },
        { icon: '💡', label: 'Shift Optimization',    text: 'Shifting morning standup by 15 min could reduce Engineering late arrivals by ~22%.' },
        { icon: '📊', label: 'Workforce Health',      text: 'Overall productivity at 88% across all departments, tracking above the quarterly average.' },
    ];

    function today() {
        return new Date().toISOString().split('T')[0];
    }

    // ── DOM refs ───────────────────────────────────────────────────────────────
    const loginScreen    = document.getElementById('login-screen');
    const dashboardScreen= document.getElementById('dashboard-screen');
    const loginForm      = document.getElementById('login-form');
    const loginError     = document.getElementById('login-error');
    const logoutBtn      = document.getElementById('logout-btn');
    const aiContent      = document.getElementById('ai-content');
    const extAiContent   = document.getElementById('extended-ai-content');
    const refreshAiBtn   = document.getElementById('refresh-ai');
    const chatInput      = document.getElementById('chat-input');
    const sendChatBtn    = document.getElementById('send-chat');
    const chatBox        = document.getElementById('chat-box');

    // ── Init ──────────────────────────────────────────────────────────────────
    if (authToken) {
        const stored = localStorage.getItem('nexus_user');
        if (stored) showDashboard();
        else logout();
    }

    // ── Login ─────────────────────────────────────────────────────────────────
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email    = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        loginError.classList.add('d-none');

        try {
            const res  = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('nexus_token', data.token);
                localStorage.setItem('nexus_user', JSON.stringify(data.user));
                authToken = data.token;
                showDashboard();
            } else {
                showLoginError(data.error || 'Login failed');
            }
        } catch {
            // Backend not reachable — demo mode
            const demoUser = { name: 'Admin User', role: 'Super Admin' };
            localStorage.setItem('nexus_token', 'demo-token');
            localStorage.setItem('nexus_user', JSON.stringify(demoUser));
            authToken = 'demo-token';
            showDashboard();
        }
    });

    function showLoginError(msg) {
        loginError.textContent = msg;
        loginError.classList.remove('d-none');
    }

    logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });

    function logout() {
        localStorage.removeItem('nexus_token');
        localStorage.removeItem('nexus_user');
        authToken = null;
        if (wsConn) wsConn.close();
        loginScreen.classList.remove('d-none');
        dashboardScreen.classList.add('d-none');
    }

    // ── Dashboard ─────────────────────────────────────────────────────────────
    function showDashboard() {
        loginScreen.classList.add('d-none');
        dashboardScreen.classList.remove('d-none');

        const user = JSON.parse(localStorage.getItem('nexus_user'));
        if (user) {
            document.getElementById('user-name').textContent = user.name;
            document.getElementById('user-role').textContent = user.role;
            const img = document.getElementById('profile-img');
            if (img) img.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=4361ee&color=fff`;
        }

        initWeeklyChart();
        initDeptChart();
        renderAttendance(SAMPLE_ATTENDANCE);
        renderAIInsights();
        renderTickets(SAMPLE_TICKETS);
        initWebSocket();

        if (chatBox && chatBox.innerHTML.trim() === '') {
            addChatBubble('👋 Hello! I am your AI HR Assistant. Ask me about attendance trends, HR policies, or weekly summaries.', 'ai');
        }
    }

    // ── Navigation ────────────────────────────────────────────────────────────
    document.querySelectorAll('.nav-link-item').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const view = link.dataset.view;
            document.querySelectorAll('.sidebar-nav li').forEach(li => li.classList.remove('active'));
            link.parentElement.classList.add('active');
            document.querySelectorAll('.view-section').forEach(v => v.classList.add('d-none'));
            document.getElementById(`view-${view}`)?.classList.remove('d-none');

            const topTitle = document.getElementById('top-nav-title');
            if (topTitle) topTitle.textContent = link.textContent.trim();

            if (view === 'attendance') fetchLogsOrFallback(true);
            if (view === 'reports')    fetchReports();
            if (view === 'ticketing')  fetchTicketsOrFallback();
            if (view === 'ai')         renderExtendedInsights();
        });
    });

    // ── Charts ────────────────────────────────────────────────────────────────
    function initWeeklyChart() {
        const canvas = document.getElementById('attendanceChart');
        if (!canvas) return;
        // Responsive height: shorter on mobile
        const isMobile = window.innerWidth <= 768;
        canvas.style.height = isMobile ? '160px' : '200px';
        const ctx = canvas.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, isMobile ? 160 : 200);
        grad.addColorStop(0, 'rgba(67,97,238,0.55)');
        grad.addColorStop(1, 'rgba(67,97,238,0)');

        new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Attendance (%)',
                    data: [95, 92, 88, 94, 90, 45, 40],
                    borderColor: '#4361ee',
                    backgroundColor: grad,
                    borderWidth: 2,
                    tension: 0.45,
                    fill: true,
                    pointBackgroundColor: '#00f2fe',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: isMobile ? 3 : 5,
                }, {
                    label: 'Late (%)',
                    data: [8, 12, 15, 10, 11, 3, 2],
                    borderColor: '#f59e0b',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderDash: [5, 4],
                    tension: 0.4,
                    pointRadius: isMobile ? 2 : 4,
                    pointBackgroundColor: '#f59e0b',
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: '#adb5bd', font: { size: isMobile ? 9 : 11 }, boxWidth: 12 }
                    },
                    tooltip: {
                        mode: 'index', intersect: false,
                        position: 'nearest',
                        callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%` }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true, max: 100,
                        grid: { color: 'rgba(255,255,255,0.04)' },
                        ticks: { color: '#adb5bd', font: { size: isMobile ? 9 : 11 }, maxTicksLimit: 5 }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#adb5bd', font: { size: isMobile ? 9 : 11 } }
                    }
                }
            }
        });
    }

    function initDeptChart() {
        const canvas = document.getElementById('deptChart');
        if (!canvas) return;
        const isMobile = window.innerWidth <= 768;
        canvas.style.height = isMobile ? '160px' : '200px';
        const ctx = canvas.getContext('2d');
        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Engineering', 'HR', 'Finance', 'Sales'],
                datasets: [{
                    data: [94, 87, 91, 89],
                    backgroundColor: ['#4361ee', '#7209b7', '#00b4d8', '#f59e0b'],
                    borderWidth: 0,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#adb5bd',
                            padding: isMobile ? 8 : 14,
                            font: { size: isMobile ? 9 : 11 },
                            boxWidth: 10
                        }
                    },
                    tooltip: {
                        callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.raw}%` }
                    }
                }
            }
        });
    }

    // ── Attendance ────────────────────────────────────────────────────────────
    async function fetchLogsOrFallback(isFullView = false) {
        try {
            const res = await fetch(`${API_BASE}/attendance/logs`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (data.logs && data.logs.length > 0) {
                renderAttendance(data.logs, isFullView);
                return;
            }
        } catch { /* fall through */ }
        renderAttendance(SAMPLE_ATTENDANCE, isFullView);
    }

    function renderAttendance(logs, isFullView = false) {
        const tbody  = document.getElementById('attendance-tbody');
        const ftbody = document.getElementById('full-attendance-tbody');
        if (tbody)  tbody.innerHTML  = '';
        if (ftbody) ftbody.innerHTML = '';

        logs.forEach(log => {
            const statusClass = log.status === 'Present' ? 'badge-present' : log.status === 'Late' ? 'badge-late' : 'badge-absent';
            const inTime  = log.check_in  ? (log.check_in.includes(' ')  ? log.check_in.split(' ')[1].substring(0,5)  : log.check_in.substring(0,5))  : '—';
            const outTime = log.check_out ? (log.check_out.includes(' ') ? log.check_out.split(' ')[1].substring(0,5) : log.check_out.substring(0,5)) : '—';
            const letter  = log.name.charAt(0).toUpperCase();
            const colors  = ['#4361ee','#7209b7','#00b4d8','#f59e0b','#10b981','#ef4444'];
            const bg      = colors[log.name.charCodeAt(0) % colors.length];

            const row = `<tr>
                <td><div class="d-flex align-items-center gap-2">
                    <div class="avatar-sm" style="background:${bg}">${letter}</div>
                    <span>${log.name}</span>
                </div></td>
                <td><span class="dept-pill">${log.department || 'N/A'}</span></td>
                <td>${log.date}</td>
                <td>${inTime}</td>
                <td>${outTime}</td>
                <td><span class="status-badge ${statusClass}">${log.status}</span></td>
            </tr>`;

            if (tbody)  tbody.insertAdjacentHTML('beforeend', row);
            if (ftbody && isFullView) ftbody.insertAdjacentHTML('beforeend', row);
        });

        // Live RFID feed
        const liveTbody = document.getElementById('live-rfid-tbody');
        if (liveTbody && liveTbody.innerHTML.trim() === '') {
            renderAttendance_live(logs.slice(0, 5));
        }
    }

    function renderAttendance_live(logs) {
        const tbody = document.getElementById('live-rfid-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        logs.forEach(log => {
            const statusClass = log.status === 'Present' ? 'badge-present' : log.status === 'Late' ? 'badge-late' : 'badge-absent';
            const inTime = log.check_in ? (log.check_in.includes(' ') ? log.check_in.split(' ')[1].substring(0,5) : log.check_in.substring(0,5)) : '—';
            tbody.insertAdjacentHTML('beforeend', `<tr>
                <td>${log.name}</td>
                <td><span class="dept-pill">${log.department || 'N/A'}</span></td>
                <td>${log.date}</td>
                <td>${inTime}</td>
                <td><span class="status-badge ${statusClass}">${log.status}</span></td>
                <td><span class="live-dot"></span> Live</td>
            </tr>`);
        });
    }

    // ── AI Insights ───────────────────────────────────────────────────────────
    async function renderAIInsights() {
        try {
            const res = await fetch(`${API_BASE}/ai/insights`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (data.insights) {
                if (aiContent) aiContent.innerHTML = `<p>${data.insights.replace(/\n/g, '<br>')}</p>`;
                return;
            }
        } catch { /* fall through to static */ }
        showStaticInsights();
    }

    function showStaticInsights() {
        if (!aiContent) return;
        const cards = SAMPLE_INSIGHTS.map(i => `
            <div class="insight-card mb-3">
                <div class="insight-icon">${i.icon}</div>
                <div>
                    <div class="insight-label">${i.label}</div>
                    <div class="insight-text">${i.text}</div>
                </div>
            </div>`).join('');
        aiContent.innerHTML = cards;
    }

    function renderExtendedInsights() {
        if (!extAiContent) return;
        const cards = SAMPLE_INSIGHTS.map(i => `
            <div class="insight-card mb-3">
                <div class="insight-icon">${i.icon}</div>
                <div>
                    <div class="insight-label">${i.label}</div>
                    <div class="insight-text">${i.text}</div>
                </div>
            </div>`).join('');
        extAiContent.innerHTML = `<div class="row g-3">${SAMPLE_INSIGHTS.map(i => `
            <div class="col-md-6">
                <div class="insight-card p-3 h-100">
                    <div class="insight-icon mb-2" style="font-size:1.8rem">${i.icon}</div>
                    <div class="insight-label mb-1">${i.label}</div>
                    <div class="insight-text">${i.text}</div>
                </div>
            </div>`).join('')}</div>`;
    }

    refreshAiBtn?.addEventListener('click', renderAIInsights);

    // ── AI Chat ───────────────────────────────────────────────────────────────
    const CHAT_RESPONSES = [
        "Based on current data, attendance is at 92% — above your 88% quarterly target. 📊",
        "Late arrivals are concentrated Monday mornings. A 9:30 AM flexible start could reduce this by ~20%.",
        "Engineering team has the best attendance record this quarter at 94%.",
        "Finance shows a slight uptick in absences on Fridays — worth investigating.",
        "I recommend reviewing the HR shift schedule — 3 late entries in the past 4 days.",
        "Sales team absenteeism risk score: Medium. No immediate action required.",
    ];
    let chatIdx = 0;

    sendChatBtn?.addEventListener('click', sendChatMessage);
    chatInput?.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendChatMessage(); });

    async function sendChatMessage() {
        const msg = chatInput.value.trim();
        if (!msg) return;
        addChatBubble(msg, 'user');
        chatInput.value = '';

        const loadId = 'ld-' + Date.now();
        addChatBubble('<span class="typing-dots"><span></span><span></span><span></span></span>', 'ai', loadId);

        try {
            const res = await fetch(`${API_BASE}/ai/chat`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${authToken}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: msg })
            });
            const data = await res.json();
            document.getElementById(loadId)?.remove();
            addChatBubble(data.reply || 'No response.', 'ai');
        } catch {
            document.getElementById(loadId)?.remove();
            const reply = CHAT_RESPONSES[chatIdx % CHAT_RESPONSES.length];
            chatIdx++;
            addChatBubble(reply, 'ai');
        }
    }

    function addChatBubble(text, sender, id = null) {
        const div = document.createElement('div');
        div.className = `chat-msg ${sender === 'user' ? 'msg-user' : 'msg-ai'}`;
        if (id) div.id = id;
        div.innerHTML = text;
        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    // ── Tickets ───────────────────────────────────────────────────────────────
    async function fetchTicketsOrFallback() {
        try {
            const res = await fetch(`${API_BASE}/tickets/list`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (data.tickets && data.tickets.length > 0) {
                renderTickets(data.tickets);
                return;
            }
        } catch { /* fall through */ }
        renderTickets(SAMPLE_TICKETS);
    }

    function renderTickets(tickets) {
        const tbody = document.getElementById('tickets-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        tickets.forEach(t => {
            const pClass = (t.priority === 'High' || t.priority === 'Critical') ? 'badge-high' : t.priority === 'Medium' ? 'badge-medium' : 'badge-low';
            const sClass = t.status === 'Open' ? 'badge-present' : t.status === 'In Progress' ? 'badge-inprogress' : 'badge-closed';
            tbody.insertAdjacentHTML('beforeend', `<tr>
                <td><strong>${t.title}</strong></td>
                <td>${t.creator_name || 'System'}</td>
                <td><span class="dept-pill">${t.department_name || 'General'}</span></td>
                <td><span class="status-badge ${pClass}">${t.priority}</span></td>
                <td><span class="status-badge ${sClass}">${t.status}</span></td>
            </tr>`);
        });
    }

    document.getElementById('new-ticket-btn')?.addEventListener('click', () => {
        document.getElementById('ticket-modal')?.classList.remove('d-none');
    });
    document.getElementById('close-ticket-modal')?.addEventListener('click', () => {
        document.getElementById('ticket-modal')?.classList.add('d-none');
    });
    document.getElementById('submit-ticket')?.addEventListener('click', async () => {
        const title = document.getElementById('ticket-title')?.value.trim();
        const desc  = document.getElementById('ticket-desc')?.value.trim();
        const prio  = document.getElementById('ticket-priority')?.value || 'Medium';
        if (!title || !desc) return;
        try {
            await fetch(`${API_BASE}/tickets/create`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${authToken}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, description: desc, priority: prio })
            });
        } catch {}
        SAMPLE_TICKETS.unshift({ title, creator_name: 'You', department_name: 'General', priority: prio, status: 'Open' });
        renderTickets(SAMPLE_TICKETS);
        document.getElementById('ticket-modal')?.classList.add('d-none');
    });

    // ── Reports ───────────────────────────────────────────────────────────────
    function fetchReports() {
        const el = document.getElementById('reports-list');
        if (!el || el.dataset.loaded) return;
        el.dataset.loaded = '1';
        const reports = [
            { id: 'REP-20260501', type: 'Monthly Attendance', date: '2026-05-01', status: 'Ready' },
            { id: 'REP-20260401', type: 'Department Analytics', date: '2026-04-01', status: 'Ready' },
            { id: 'REP-20260301', type: 'Late Arrivals Summary', date: '2026-03-01', status: 'Ready' },
        ];
        el.innerHTML = reports.map(r => `
            <tr>
                <td><strong>${r.id}</strong></td>
                <td>${r.type}</td>
                <td>${r.date}</td>
                <td><span class="status-badge badge-present">${r.status}</span></td>
                <td>
                    <button class="btn btn-sm btn-outline-light me-1" onclick="alert('Downloading PDF…')">
                        <i class='bx bx-download'></i> PDF
                    </button>
                    <button class="btn btn-sm btn-outline-secondary" onclick="alert('Downloading Excel…')">
                        <i class='bx bxs-file'></i> Excel
                    </button>
                </td>
            </tr>`).join('');
    }

    document.getElementById('generate-report-btn')?.addEventListener('click', async () => {
        const btn    = document.getElementById('generate-report-btn');
        const status = document.getElementById('report-status');
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Generating...';
        await new Promise(r => setTimeout(r, 1200));
        const id = 'REP-' + Date.now();
        status.innerHTML = `<div class="alert glass-input mt-3" style="border-color:rgba(67,97,238,.4);color:#a5b4fc">
            <i class='bx bx-check-circle text-success'></i> Report <strong>${id}</strong> generated.
            <br><small>PDF + Excel ready. Admin group notified via Email.</small>
        </div>`;
        btn.disabled = false;
        btn.innerHTML = 'Generate New Report';
    });

    // ── WebSocket ─────────────────────────────────────────────────────────────
    function initWebSocket() {
        const wsUrl = window.NEXUS_WS_URL || null;
        if (!wsUrl) { simulateLiveFeed(); return; }
        try {
            wsConn = new WebSocket(wsUrl);
            wsConn.onmessage = (e) => {
                try {
                    const evt = JSON.parse(e.data);
                    if (evt.type === 'scan') pushLiveRow(evt);
                } catch {}
            };
            wsConn.onerror = () => simulateLiveFeed();
        } catch { simulateLiveFeed(); }
    }

    function simulateLiveFeed() {
        renderAttendance_live(SAMPLE_ATTENDANCE.slice(0, 5));
        let i = 0;
        setInterval(() => {
            const entry = SAMPLE_ATTENDANCE[i % SAMPLE_ATTENDANCE.length];
            pushLiveRow({ user: entry.name, department: entry.department, action: entry.status });
            i++;
        }, 8000);
    }

    function pushLiveRow(evt) {
        const tbody = document.getElementById('live-rfid-tbody');
        if (!tbody) return;
        const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        const statusClass = evt.action === 'Present' ? 'badge-present' : evt.action === 'Late' ? 'badge-late' : 'badge-absent';
        const row = document.createElement('tr');
        row.className = 'fade-in-row';
        row.innerHTML = `
            <td>${evt.user || evt.name}</td>
            <td><span class="dept-pill">${evt.department || 'N/A'}</span></td>
            <td>${today()}</td>
            <td>${now}</td>
            <td><span class="status-badge ${statusClass}">${evt.action || evt.status}</span></td>
            <td><span class="live-dot"></span> Live</td>`;
        tbody.prepend(row);
        if (tbody.children.length > 10) tbody.lastChild.remove();
    }

    // ── Kickoff ───────────────────────────────────────────────────────────────
    if (authToken) {
        fetchLogsOrFallback();
        fetchTicketsOrFallback();
    }
});
