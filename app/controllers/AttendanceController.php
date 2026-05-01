<?php
namespace App\Controllers;

use App\Models\Attendance;
use App\Models\User;
use App\Models\AuditLog;
use App\Middleware\AuthMiddleware;
use App\Services\RedisService;
use App\Services\LoggerService;
use App\Middleware\SecurityMiddleware;

class AttendanceController {
    private Attendance $attendanceModel;
    private User       $userModel;
    private AuditLog   $auditLog;

    public function __construct() {
        $this->attendanceModel = new Attendance();
        $this->userModel       = new User();
        $this->auditLog        = new AuditLog();
    }

    public function handleRequest(string $method, array $uri): void {
        $action = $uri[2] ?? '';

        if ($method === 'POST' && $action === 'scan') {
            $this->scanRFID();
        } elseif ($method === 'GET' && $action === 'logs') {
            $this->getLogs();
        } elseif ($method === 'GET' && $action === 'stats') {
            $this->getDashboardStats();
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'Not found']);
        }
    }

    /** ESP32 RFID scan endpoint — secured by API key, not JWT */
    private function scanRFID(): void {
        $headers = function_exists('apache_request_headers') ? apache_request_headers() : [];
        $apiKey  = $headers['x-api-key'] ?? $headers['X-Api-Key'] ?? '';
        $validKey = $_ENV['ESP32_API_KEY'] ?? 'esp32_secret_key_123';

        if (!hash_equals($validKey, $apiKey)) {
            http_response_code(401);
            echo json_encode(['error' => 'Unauthorized hardware']);
            return;
        }

        $data = json_decode(file_get_contents('php://input'));

        if (!isset($data->uid)) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing RFID UID']);
            return;
        }

        $uid  = SecurityMiddleware::sanitize($data->uid);
        $user = $this->userModel->findByRfid($uid);

        if (!$user) {
            LoggerService::warning('Unknown RFID scan', ['uid' => $uid]);
            http_response_code(404);
            echo json_encode(['error' => 'User not found for this RFID']);
            return;
        }

        $result = $this->attendanceModel->logAttendance($user['id']);

        LoggerService::info('RFID Scan', ['user' => $user['name'], 'action' => $result['status']]);
        $this->auditLog->write($user['id'], 'RFID_SCAN', json_encode($result));

        // Publish to Redis Pub/Sub → WebSocket clients
        try {
            RedisService::publishEvent('attendance_updates', [
                'type'       => 'scan',
                'user'       => $user['name'],
                'department' => $user['department_id'],
                'action'     => $result['status'],
                'ts'         => time(),
            ]);
            // Invalidate dashboard cache
            RedisService::getClient()->del('attendance_logs_cache');
            RedisService::getClient()->del('dashboard_stats_cache');
        } catch (\Exception $e) {
            LoggerService::warning('Redis publish failed', ['error' => $e->getMessage()]);
        }

        echo json_encode(['message' => 'Scan processed', 'user' => $user['name'], 'result' => $result]);
    }

    /** Attendance logs — JWT protected, Redis cached */
    private function getLogs(): void {
        AuthMiddleware::authenticate();

        $cacheKey = 'attendance_logs_cache';
        $cached   = RedisService::getAnalytics($cacheKey);

        if ($cached !== null) {
            echo json_encode(['logs' => $cached, 'source' => 'redis']);
            return;
        }

        $logs = $this->attendanceModel->getRecentLogs();
        RedisService::cacheAnalytics($cacheKey, $logs, 300); // 5 min TTL

        echo json_encode(['logs' => $logs, 'source' => 'db']);
    }

    /** Dashboard stats */
    private function getDashboardStats(): void {
        AuthMiddleware::authenticate();

        $cacheKey = 'dashboard_stats_cache';
        $cached   = RedisService::getAnalytics($cacheKey);

        if ($cached !== null) {
            echo json_encode(['stats' => $cached, 'source' => 'redis']);
            return;
        }

        $stats = $this->attendanceModel->getDailyStats();
        RedisService::cacheAnalytics($cacheKey, $stats, 120); // 2 min TTL

        echo json_encode(['stats' => $stats, 'source' => 'db']);
    }
}
