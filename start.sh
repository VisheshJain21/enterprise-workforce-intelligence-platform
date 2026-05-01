#!/bin/bash
# ══════════════════════════════════════════════════════════════════════════
# Nexus — Smart Start Script
# ══════════════════════════════════════════════════════════════════════════
set -e

BLUE='\033[0;34m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${BLUE}[Nexus]${NC} $1"; }
ok()   { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; }

echo ""
echo "╔══════════════════════════════════════════════════╗"
echo "║    🧠 NEXUS Workforce Intelligence Platform       ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""

# Kill any stale processes on our ports
kill $(lsof -ti:3000) 2>/dev/null || true
kill $(lsof -ti:8000) 2>/dev/null || true
sleep 0.5

# Copy env if not present
if [ ! -f .env ]; then
    cp .env.example .env 2>/dev/null || true
fi

# ── OPTION 1: Docker ──────────────────────────────────────────────────────
if command -v docker &>/dev/null && docker info &>/dev/null 2>&1; then
    ok "Docker is running — starting full LAMP stack..."
    docker compose up -d --build
    sleep 5
    ok "Docker stack started:"
    echo "  🌐 Platform → http://localhost:8000"
    echo "  📡 WebSocket → ws://localhost:8080"
    exit 0
fi

warn "Docker not available."
echo ""

# ── OPTION 2: PHP built-in server ─────────────────────────────────────────
if command -v php &>/dev/null; then
    ok "PHP found — starting PHP backend + Node frontend..."
    if command -v composer &>/dev/null; then
        composer install --no-interaction --no-progress --quiet 2>/dev/null || true
    fi
    php -S 0.0.0.0:8000 -t public/ > logs/php-server.log 2>&1 &
    echo $! > .php-server.pid
    node dev-server.js &
    echo $! > .dev-server.pid
    sleep 1
    ok "Servers started:"
    echo "  🌐 Frontend → http://localhost:3000"
    echo "  ⚙️  PHP API  → http://localhost:8000/api"
    echo ""
    echo "  Login: admin@enterprise.com / admin123"
    echo "  Stop:  kill \$(cat .php-server.pid .dev-server.pid)"
    wait
    exit 0
fi

# ── OPTION 3: Node.js only (Mock API + Frontend) ───────────────────────────
if command -v node &>/dev/null; then
    ok "Node.js found — starting Mock API backend + Frontend..."
    echo ""

    # Start mock backend on port 8000
    node mock-backend.js &
    MOCK_PID=$!
    echo $MOCK_PID > .mock-backend.pid
    sleep 0.5

    # Verify mock backend is up
    if kill -0 $MOCK_PID 2>/dev/null; then
        ok "Mock API backend running on :8000 (PID: $MOCK_PID)"
    else
        err "Mock backend failed to start. Check mock-backend.js"
        exit 1
    fi

    # Start frontend dev server (proxies /api → :8000)
    node dev-server.js &
    DEV_PID=$!
    echo $DEV_PID > .dev-server.pid
    sleep 0.5

    echo ""
    echo "╔══════════════════════════════════════════════════╗"
    echo "║   ✅ NEXUS Platform Ready                         ║"
    echo "╠══════════════════════════════════════════════════╣"
    echo "║   🌐 Open → http://localhost:3000                ║"
    echo "║   ⚙️  API  → http://localhost:8000/api/health    ║"
    echo "╚══════════════════════════════════════════════════╝"
    echo ""
    echo "  Login: admin@enterprise.com / admin123"
    echo "  Press Ctrl+C to stop all servers"
    echo ""

    # Clean shutdown on Ctrl+C
    trap 'echo ""; log "Stopping servers..."; kill $MOCK_PID $DEV_PID 2>/dev/null; rm -f .mock-backend.pid .dev-server.pid; exit 0' INT TERM

    wait
    exit 0
fi

err "No runtime found! Install Node.js → https://nodejs.org"
exit 1
