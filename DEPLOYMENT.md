# 🚀 Nexus Deployment Guide
## Hybrid Architecture: Vercel (Frontend) + VPS/Cloud (Backend)

---

## 🗺️ Architecture Overview

```
  ┌─────────────────────────────────────────────────┐
  │           USER'S BROWSER                        │
  └────────────────┬────────────────────────────────┘
                   │
       ┌───────────▼──────────────┐
       │   VERCEL CDN (Frontend)   │   index.html + config.js
       │   nexus-workforce.vercel  │   + style.css + main.js
       │   .app / yourdomain.com   │
       └───────────┬──────────────┘
                   │ fetch(NEXUS_API_BASE + '/attendance/logs')
                   │ JWT Bearer token
                   ▼
       ┌───────────────────────────┐
       │   BACKEND SERVER (VPS)    │   Apache/Nginx + PHP 8.2
       │   api.yourdomain.com      │   MySQL + Redis + Ratchet WS
       └───────────────────────────┘
```

---

## 1️⃣ Local Development (No Docker / No PHP Needed)

> Works right now on your Mac with just Node.js 16.

```bash
# Start the dev server — frontend on :3000, proxies /api → :8000
npm run dev
```

Open **http://localhost:3000** — logs in with demo data automatically.

> **With PHP backend:** Start PHP on port 8000 first, then `npm run dev`.
> ```bash
> # Terminal 1
> php -S 0.0.0.0:8000 -t public/
> # Terminal 2
> npm run dev
> ```

---

## 2️⃣ Frontend → Vercel

### Step 1 — Connect repo

```bash
# Install Vercel CLI (one-time)
npm i -g vercel

# In project root:
vercel login
vercel
# > Link to existing project? No
# > What's your project name? nexus-workforce
# > Which directory? ./   (build outputs to public/)
```

### Step 2 — Set environment variables

**Option A — Vercel CLI (recommended)**
```bash
vercel env add NEXUS_API_BASE
# Enter: https://api.yourdomain.com/api

vercel env add NEXUS_WS_URL
# Enter: wss://api.yourdomain.com:8080
# (leave blank if not using real WebSocket yet)
```

**Option B — Vercel Dashboard**
```
Dashboard → nexus-workforce → Settings → Environment Variables

NEXUS_API_BASE  =  https://api.yourdomain.com/api
NEXUS_WS_URL    =  wss://api.yourdomain.com:8080
```

### Step 3 — Deploy

```bash
vercel --prod
# Vercel runs: npm run build  → node build.js
# which injects env vars into public/assets/js/config.js
# then serves public/ from global CDN
```

> **How env injection works:**
> `build.js` reads `NEXUS_API_BASE` and writes it into `config.js`.
> The browser loads `config.js` first, setting `window.NEXUS_API_BASE`.
> `main.js` reads `window.NEXUS_API_BASE` for all API calls.

---

## 3️⃣ Backend → Ubuntu VPS

### Prerequisites
```bash
# Ubuntu 22.04 LTS
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx php8.2 php8.2-fpm php8.2-mysql \
    php8.2-mbstring php8.2-xml php8.2-curl php8.2-sockets \
    php8.2-bcmath php8.2-gd \
    mysql-server redis-server git curl unzip
```

### Deploy application
```bash
sudo mkdir -p /opt/nexus-workforce
sudo chown $USER:$USER /opt/nexus-workforce
git clone https://github.com/yourorg/nexus-workforce.git /opt/nexus-workforce
cd /opt/nexus-workforce

# Install PHP deps
curl -sS https://getcomposer.org/installer | php
sudo mv composer.phar /usr/local/bin/composer
composer install --no-dev --optimize-autoloader
```

### Configure environment
```bash
cp .env.example .env
nano .env
```

**Key variables to set:**
```ini
APP_ENV=production
FRONTEND_URL=https://nexus-workforce.vercel.app   # your Vercel URL

DB_HOST=127.0.0.1
DB_NAME=workforce_db
DB_USER=workforce_user
DB_PASS=your_strong_password

JWT_SECRET=your_64_char_hex_secret   # openssl rand -hex 32

REDIS_HOST=127.0.0.1
GROQ_API_KEY=gsk_...
```

### Configure MySQL
```bash
sudo mysql -u root << 'SQL'
CREATE DATABASE IF NOT EXISTS workforce_db CHARACTER SET utf8mb4;
CREATE USER 'workforce_user'@'localhost' IDENTIFIED BY 'your_strong_password';
GRANT ALL PRIVILEGES ON workforce_db.* TO 'workforce_user'@'localhost';
FLUSH PRIVILEGES;
SQL

# Import schema + seed data
mysql -u workforce_user -p workforce_db < database/schema.sql
```

### Configure Nginx
```bash
sudo cp nginx.conf /etc/nginx/sites-available/nexus-api
# Edit the file: replace api.yourdomain.com with your domain
sudo nano /etc/nginx/sites-available/nexus-api

sudo ln -s /etc/nginx/sites-available/nexus-api /etc/nginx/sites-enabled/
sudo nginx -t && sudo nginx -s reload
```

### SSL with Let's Encrypt
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d api.yourdomain.com
```

### Start WebSocket server (systemd service)
```bash
sudo tee /etc/systemd/system/nexus-ws.service << 'EOF'
[Unit]
Description=Nexus WebSocket Server
After=network.target

[Service]
User=www-data
WorkingDirectory=/opt/nexus-workforce
ExecStart=/usr/bin/php /opt/nexus-workforce/bin/websocket.php
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable nexus-ws
sudo systemctl start nexus-ws
sudo systemctl status nexus-ws
```

### Verify
```bash
curl https://api.yourdomain.com/api/health
# Expected: {"status":"ok","service":"nexus-api","ts":...}
```

---

## 4️⃣ Backend → Railway (Easier Cloud Alternative)

```bash
# Install Railway CLI
npm i -g @railway/cli
railway login

# In project root:
railway init
railway add --database mysql
railway add --database redis

# Set env vars
railway variables set FRONTEND_URL=https://nexus-workforce.vercel.app
railway variables set JWT_SECRET=$(openssl rand -hex 32)

# Deploy
railway up
```

> Railway auto-detects PHP via nixpacks and sets up the web server.
> Get your API URL from: Railway Dashboard → Deployments → Domain

---

## 5️⃣ Backend → Docker (When Docker Desktop is running)

```bash
# Start all 4 containers
docker compose up -d --build

# Import schema (first time only)
docker compose exec db mysql -u workforce_user -psecretpassword workforce_db < database/schema.sql

# Check health
curl http://localhost:8000/api/health
```

---

## 🔗 Connecting Frontend to Backend

### CORS is handled automatically in `public/api/index.php`:
- Any URL matching `FRONTEND_URL` in your backend `.env` ✅
- Any `*.vercel.app` preview URL ✅
- `localhost:3000` and `localhost:8000` for local dev ✅

### API call example (already in main.js):
```javascript
// config.js sets window.NEXUS_API_BASE = 'https://api.yourdomain.com/api'
const res = await fetch(`${window.NEXUS_API_BASE}/attendance/logs`, {
    headers: {
        'Authorization': `Bearer ${localStorage.getItem('nexus_token')}`,
        'Content-Type': 'application/json'
    }
});
```

### WebSocket connection:
```javascript
// config.js sets window.NEXUS_WS_URL = 'wss://api.yourdomain.com:8080'
const ws = new WebSocket(window.NEXUS_WS_URL);
ws.onmessage = (e) => {
    const event = JSON.parse(e.data); // { type: 'scan', user: '...', ... }
    // Frontend auto-falls back to simulated feed if WS is unavailable
};
```

---

## 🛠️ Troubleshooting

| Problem | Fix |
|---------|-----|
| `API_BASE = '__NEXUS_API_BASE__'` in browser | `NEXUS_API_BASE` env var not set in Vercel — add it and redeploy |
| CORS error in browser console | Add your Vercel URL to `FRONTEND_URL` in backend `.env` |
| `502 Backend unavailable` | PHP backend / Docker not running — check `curl localhost:8000/api/health` |
| WebSocket not connecting | Verify port 8080 is open in your VPS firewall; check `systemctl status nexus-ws` |
| `Login failed` but backend is up | Run `mysql ... < database/schema.sql` to seed the admin user |
| Docker socket error | Install/start Docker Desktop, or use `npm run dev` instead |
| Vercel build fails | Check build logs — `node build.js` must succeed; verify `package.json` exists |

---

## 📁 Key Files Reference

| File | Purpose |
|------|---------|
| `build.js` | Injects `NEXUS_API_BASE` env var into `config.js` at Vercel build time |
| `dev-server.js` | Local Node.js server for frontend-only dev (no PHP/Docker needed) |
| `public/assets/js/config.js` | Auto-generated — sets `window.NEXUS_API_BASE` |
| `vercel.json` | Vercel: runs `npm run build`, serves `public/`, SPA rewrites |
| `nginx.conf` | Copy to VPS for production Nginx + PHP-FPM + SSL setup |
| `railway.toml` | Railway cloud deployment config |
| `.env.example` | Backend environment template |
| `.env.frontend.example` | Vercel environment variable reference |
| `start.sh` | Smart start: Docker → PHP → Node.js fallback |
