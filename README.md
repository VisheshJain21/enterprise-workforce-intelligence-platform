# Enterprise Workforce Intelligence Platform (Nexus Portal)

![CI/CD Pipeline](https://img.shields.io/badge/build-passing-brightgreen)
![Docker](https://img.shields.io/badge/docker-containerized-blue)
![Redis](https://img.shields.io/badge/redis-caching-red)
![WebSockets](https://img.shields.io/badge/websockets-realtime-orange)
![PHP](https://img.shields.io/badge/php-8.2-777bb4)

A full-stack, enterprise-grade platform combining RFID hardware integration, AI analytics, and a powerful dashboard to monitor and manage workforce activity. Built with a modular LAMP architecture and containerized using Docker.

## 🧠 Engineering Highlights
- **Enterprise-grade modular architecture**
- **RESTful API ecosystem**
- **Secure JWT authentication**
- **AI-integrated workforce analytics**
- **Dockerized infrastructure**
- **CI/CD automation**
- **Real-time attendance processing**
- **Scalable database schema**

---

## 🧩 Architecture Overview

```mermaid
graph TD
    Client[Web Dashboard HTML/JS] -->|REST / WebSockets| API[API Gateway index.php]
    Hardware[ESP32 RFID Scanner] -->|POST x-api-key| API
    
    subgraph "Backend Services"
        API --> Auth[Auth Middleware]
        Auth --> Controllers[PHP Controllers]
        Controllers --> Cache[(Redis Cache & Pub/Sub)]
        Controllers --> DB[(MySQL 8.0)]
        Controllers --> AI[AI Service OpenAI/Groq]
        Controllers --> Logger[Monolog ELK Concepts]
    end
    
    Cache -->|Real-time Events| WS[WebSocket Server]
    WS -->|Live Updates| Client
```

---

## ⚡ Scalability & Core Features

### 1. Redis Caching ⚡
Integrated **Redis** to massively boost architecture maturity. 
- **Caching Layer:** Attendance analytics and dashboard stats are cached in Redis.
- **Benefits:** Results in sub-millisecond dashboard loads, vastly reduced MySQL database calls, and sets the foundation for a horizontally scalable architecture.

### 2. WebSockets / Real-Time Updates 📡
Eliminated refresh-based dashboarding by implementing a WebSocket server (`cboden/ratchet`).
- **Realtime Layer:** Pub/Sub via Redis streams events to connected clients.
- **Use Cases:** Live employee check-ins reflect instantly on the UI, updating heatmaps and stats in real-time.

### 3. Monitoring & Logs 📊
Incorporated centralized logging concepts essential for enterprise auditing.
- **Monolog Integration:** API requests, security events, and system errors are tracked and formatted.
- **Audit Logs:** Tracks login attempts and hardware interactions, preparing the system for ELK stack (Elasticsearch, Logstash, Kibana) ingestion.

### 4. Modular AI Insights 🤖
Integrates with OpenAI/Groq for predictive absenteeism modeling and an interactive HR assistant.

---

## ⚙️ CI/CD Pipeline
Automated build, testing, and container deployment using **GitHub Actions**.
The pipeline workflow (`.github/workflows/ci.yml`) executes:
- Automated PHP syntax linting.
- Dependency resolution validation.
- Docker image building and MySQL health checks.
- Deployment pipeline readiness.

---

## 👤 User Roles
The platform implements granular Role-Based Access Control (RBAC):
- **Super Admin:** Full system access, API key management, and global metrics.
- **Manager:** Department-level insights, attendance tracking, and ticket resolution.
- **Employee:** Personal attendance viewing, AI chat access, and ticket creation.

---

## 🚀 Setup Instructions

### Prerequisites
- Docker & Docker Compose
- API Keys for OpenAI/Groq

### 1. Environment Configuration
Copy the sample environment file and configure it:
```bash
cp .env.example .env
```
Ensure you add your `GROQ_API_KEY` or `OPENAI_API_KEY` to the `.env` file for AI features to work.

### 2. Start Services
Build and start the application using Docker Compose:
```bash
docker compose up -d --build
```

### 3. Install Dependencies
Run composer install inside the php container:
```bash
docker compose exec web composer install
```

### 4. Database Setup
The database schema (`database/schema.sql`) is automatically executed by the MySQL container on first startup.

### 5. Accessing the App
- **Dashboard UI:** [http://localhost:8000](http://localhost:8000)
- **Login Credentials:**
  - **Email:** `admin@enterprise.com`
  - **Password:** `admin123`

## 📡 Key API Endpoints
- `POST /api/auth/login`: Authenticate and get JWT.
- `POST /api/attendance/scan`: Hardware endpoint (requires `x-api-key` header). Send `{"uid": "RFID_TAG"}`.
- `GET /api/attendance/logs`: Fetch attendance data (Requires JWT - Redis Cached).
- `GET /api/ai/insights`: Get AI absenteeism predictions (Requires JWT).
- `POST /api/ai/chat`: Chat with HR Assistant (Requires JWT).

## 🛡️ Security Features
- SQL injections prevented via PDO prepared statements.
- Session hijacking prevented via strict JWT tokens.
- Cross-Origin Resource Sharing (CORS) headers defined in `api/index.php`.
- Hardware APIs protected by fixed API Key verification.
