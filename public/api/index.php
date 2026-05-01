<?php
// ── CORS — Dynamic Origin Whitelisting ──────────────────────────────────────
// Reads FRONTEND_URL from .env. In dev, allow localhost. Never allow *.
$allowedOrigins = array_filter([
    getenv('FRONTEND_URL')   ?: ($_ENV['FRONTEND_URL']   ?? ''),
    getenv('FRONTEND_URL_2') ?: ($_ENV['FRONTEND_URL_2'] ?? ''),
    'http://localhost:3000',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
]);

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

// Also allow any *.vercel.app subdomain (Vercel preview deployments)
$isVercelApp = preg_match('/^https:\/\/[a-z0-9\-]+\.vercel\.app$/', $origin);

if (in_array($origin, $allowedOrigins, true) || $isVercelApp) {
    header("Access-Control-Allow-Origin: {$origin}");
    header("Vary: Origin");
} elseif (empty($origin)) {
    // Same-origin or server-to-server — allow
    header("Access-Control-Allow-Origin: *");
}

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Max-Age: 3600");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token, x-api-key");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}


require_once __DIR__ . '/../../vendor/autoload.php';
require_once __DIR__ . '/../../config/database.php';

use App\Services\LoggerService;
use App\Middleware\RateLimiter;
use App\Middleware\SecurityMiddleware;

// ── Security Headers ─────────────────────────────────────────────────────────
SecurityMiddleware::setHeaders();

// ── IP-level rate limiting (60 req/min) ──────────────────────────────────────
RateLimiter::forIp(60, 60);

// ── Route Parsing ─────────────────────────────────────────────────────────────
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$parts  = array_filter(explode('/', $uri));
$parts  = array_values($parts);  // re-index

// Expected: /api/{endpoint}/{action}
// $parts[0] = 'api'
// $parts[1] = endpoint
// $parts[2] = action
$requestMethod = $_SERVER['REQUEST_METHOD'];
$endpoint      = $parts[1] ?? '';

// ── Centralized Logging ───────────────────────────────────────────────────────
LoggerService::info('API Request', [
    'method'   => $requestMethod,
    'endpoint' => $endpoint,
    'uri'      => $uri,
]);

// ── Router ────────────────────────────────────────────────────────────────────
try {
    switch ($endpoint) {
        case 'auth':
            $controller = new \App\Controllers\AuthController();
            $controller->handleRequest($requestMethod, $parts);
            break;

        case 'attendance':
            $controller = new \App\Controllers\AttendanceController();
            $controller->handleRequest($requestMethod, $parts);
            break;

        case 'ai':
            $controller = new \App\Controllers\AIController();
            $controller->handleRequest($requestMethod, $parts);
            break;

        case 'reports':
            $controller = new \App\Controllers\ReportController();
            $controller->handleRequest($requestMethod, $parts);
            break;

        case 'tickets':
            $controller = new \App\Controllers\TicketController();
            $controller->handleRequest($requestMethod, $parts);
            break;

        case 'health':
            // Simple health check for Docker/load-balancer probes
            echo json_encode([
                'status'  => 'ok',
                'service' => 'nexus-api',
                'ts'      => time(),
            ]);
            break;

        default:
            http_response_code(404);
            echo json_encode(['error' => 'Endpoint not found', 'path' => $uri]);
            break;
    }
} catch (\Throwable $e) {
    LoggerService::error('Unhandled exception', [
        'message' => $e->getMessage(),
        'trace'   => $e->getTraceAsString(),
    ]);
    http_response_code(500);
    echo json_encode(['error' => 'Internal server error']);
}
