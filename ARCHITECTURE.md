# 🏗️ Nexus — Enterprise Workforce Intelligence Platform
## Architecture & Engineering Reference

---

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         NEXUS ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌──────────────────────────────────────────┐                          │
│  │           FRONTEND LAYER (Vercel)         │                          │
│  │  HTML + Bootstrap + Chart.js + Vanilla JS │                          │
│  │  SPA routing · JWT in localStorage        │                          │
│  │  API via fetch() · WS via WebSocket()     │                          │
│  └──────────────────────┬───────────────────┘                          │
│                         │ HTTPS / JWT                                    │
│  ┌──────────────────────▼───────────────────┐                          │
│  │           API LAYER (VPS / Docker)        │                          │
│  │  Apache + PHP 8.2  ·  /public/api/        │                          │
│  │  REST Endpoints · Rate Limiting · CORS    │                          │
│  │  Security Headers · Audit Logging         │                          │
│  └────────┬──────────┬────────┬─────────────┘                          │
│           │          │        │                                          │
│  ┌────────▼──┐ ┌─────▼──┐ ┌──▼──────────┐                            │
│  │ MySQL DB  │ │ Redis  │ │  WebSocket  │                             │
│  │  Tables:  │ │ Cache  │ │  (Ratchet)  │                             │
│  │ users     │ │session │ │  Port 8080  │                             │
│  │ attendance│ │logs    │ │  Redis Sub  │                             │
│  │ tickets   │ │stats   │ │  Broadcast  │                             │
│  │ audit_logs│ │rate    │ └──────┬──────┘                             │
│  └────────┬──┘ └────────┘        │                                    │
│           │                      │ WS push                             │
│  ┌────────▼──┐      ┌────────────▼──────────┐                        │
│  │  AI Layer │      │  RFID Hardware Layer   │                        │
│  │ Groq/GPT  │      │  ESP32 → POST /scan    │                        │
│  │ Fallback  │      │  API-Key auth          │                        │
│  │ insights  │      │  Queue → Redis → WS    │                        │
│  └───────────┘      └────────────────────────┘                        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Request Flow

```
Browser                 Vercel CDN           VPS (Docker)
   │                        │                     │
   │──── POST /api/auth/login ───────────────────►│
   │                        │          RateLimiter │
   │                        │          AuthCtrl    │
   │                        │          MySQL query │
   │                        │          JWT encode  │
   │                        │          Redis cache │
   │◄─── {token, user} ─────────────────────────── │
   │                        │                     │
   │──── GET /api/attendance/logs (Bearer) ───────►│
   │                        │     AuthMiddleware   │
   │                        │     Redis HIT?       │
   │                        │       YES: return    │
   │                        │       NO: DB + cache │
   │◄─── {logs, source} ────────────────────────── │
   │                        │                     │
   │──── WS ws://vps:8080 ───────────────────────►│
   │◄═══ Real-time scan events ══════════════════── │
```

---

## 🗄️ Database Schema

| Table | Purpose |
|-------|---------|
| `users` | All platform users (Admin/Manager/Employee) |
| `departments` | Company departments |
| `attendance_logs` | RFID check-in/out records |
| `tickets` | Internal HR/IT support tickets |
| `reports_metadata` | Report generation history |
| `audit_logs` | Full action trail for compliance |

### Role Hierarchy

```
Super Admin
  └── HR Admin
        └── Manager
              └── Employee
```

---

## 📡 REST API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/login` | None | JWT login |
| `POST` | `/api/auth/logout` | JWT | Logout |
| `GET` | `/api/attendance/logs` | JWT | Recent logs (Redis cached) |
| `GET` | `/api/attendance/stats` | JWT | Dashboard stats |
| `POST` | `/api/attendance/scan` | API Key | ESP32 RFID scan |
| `GET` | `/api/ai/insights` | JWT | AI workforce insights |
| `POST` | `/api/ai/chat` | JWT | HR AI chatbot |
| `GET` | `/api/tickets/list` | JWT | All tickets |
| `POST` | `/api/tickets/create` | JWT | Create ticket |
| `GET` | `/api/reports/generate` | JWT | Generate report |
| `GET` | `/api/health` | None | Health probe |

---

## ⚡ Redis Caching Strategy

| Key | TTL | Content |
|-----|-----|---------|
| `attendance_logs_cache` | 5 min | Last 50 attendance records |
| `dashboard_stats_cache` | 2 min | Present/late/absent counts |
| `session:{userId}` | 1 hour | User session info |
| `rate:{ip_hash}` | 1 min | IP request counter |

---

## 📡 WebSocket Event Format

```json
{
  "type": "scan",
  "user": "John Doe",
  "department": 2,
  "action": "Checked In",
  "ts": 1746087600
}
```

Flow: `ESP32 → POST /api/attendance/scan → Redis PUBLISH → Ratchet WS → Browser`

---

## 🐳 Docker Deployment

```bash
# Start all containers
docker compose up -d

# View logs
docker compose logs -f web

# Scale web workers
docker compose up -d --scale web=3
```

| Container | Image | Port |
|-----------|-------|------|
| `nexus_web` | PHP 8.2 + Apache | `8000:80` |
| `nexus_ws` | PHP 8.2 (Ratchet) | `8080:8080` |
| `nexus_db` | MySQL 8.0 | `3307:3306` |
| `nexus_redis` | Redis 7 Alpine | `6379:6379` |

---

## 🌐 Deployment Steps

### Frontend → Vercel

```bash
# 1. Push public/ to GitHub
# 2. Connect repo in Vercel dashboard, root = public/
# 3. Set env vars:
#    NEXUS_API_BASE = https://api.yourcompany.com
#    NEXUS_WS_URL   = wss://api.yourcompany.com:8080
vercel deploy --prod
```

### Backend → VPS

```bash
git clone https://github.com/yourorg/nexus.git /opt/nexus
cd /opt/nexus
cp .env.example .env && nano .env
docker compose up -d
curl http://localhost:8000/api/health
```

---

## 🔒 Security Checklist

- [x] PDO prepared statements — SQL injection prevention
- [x] `password_hash()` bcrypt · `password_verify()`
- [x] `hash_equals()` for API key comparison (timing-safe)
- [x] JWT with expiry + issuer claim
- [x] Rate limiting per IP + per user (Redis)
- [x] XSS: `htmlspecialchars` + `strip_tags`
- [x] CSP, X-Frame-Options, X-Content-Type-Options
- [x] Audit log on every sensitive action
- [x] `.htaccess` blocks access outside /public

---

## 🧠 Engineering Highlights

| Capability | Implementation |
|------------|----------------|
| Modular MVC | `app/{controllers,models,services,middleware}` |
| REST API | PHP router in `/public/api/index.php` |
| JWT Auth | `firebase/php-jwt` HS256 |
| Redis Caching | `predis/predis` with TTL strategy |
| WebSockets | `cboden/ratchet` + Redis Pub/Sub |
| Docker | 4 containers with healthchecks |
| CI/CD | GitHub Actions → GHCR → VPS SSH |
| AI Analytics | Groq/OpenAI + intelligent static fallbacks |
| RFID Hardware | ESP32 → `/api/attendance/scan` (API-key) |
| Logging | Monolog JSON → ELK-ready |
| Security | CSP, rate limiting, bcrypt, prepared statements |
