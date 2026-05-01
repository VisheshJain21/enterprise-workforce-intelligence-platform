<?php
namespace App\Controllers;

use App\Models\User;
use App\Models\AuditLog;
use App\Services\LoggerService;
use App\Services\RedisService;
use App\Middleware\RateLimiter;
use Firebase\JWT\JWT;

class AuthController {
    private User     $userModel;
    private AuditLog $auditLog;

    public function __construct() {
        $this->userModel = new User();
        $this->auditLog  = new AuditLog();
    }

    public function handleRequest(string $method, array $uri): void {
        $action = $uri[2] ?? '';

        if ($method === 'POST' && $action === 'login') {
            $this->login();
        } elseif ($method === 'POST' && $action === 'logout') {
            $this->logout();
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'Not found']);
        }
    }

    private function login(): void {
        // Strict rate limit for auth: 10 attempts / 5 min per IP
        RateLimiter::forIp(10, 300);

        $data = json_decode(file_get_contents('php://input'));

        if (!isset($data->email) || !isset($data->password)) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing credentials']);
            return;
        }

        $email = filter_var(trim($data->email), FILTER_SANITIZE_EMAIL);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid email format']);
            return;
        }

        $user = $this->userModel->findByEmail($email);

        if ($user && password_verify($data->password, $user['password_hash'])) {
            $secretKey      = $_ENV['JWT_SECRET'] ?? 'change_me_in_production';
            $issuedAt       = time();
            $expirationTime = $issuedAt + 3600;  // 1 hour

            $payload = [
                'iss'  => 'nexus-workforce',
                'iat'  => $issuedAt,
                'exp'  => $expirationTime,
                'data' => [
                    'id'         => $user['id'],
                    'name'       => $user['name'],
                    'email'      => $user['email'],
                    'role'       => $user['role'],
                    'department' => $user['department_id'],
                ]
            ];

            $jwt = JWT::encode($payload, $secretKey, 'HS256');

            // Cache session info in Redis
            try {
                $redis = RedisService::getClient();
                $redis->setex('session:' . $user['id'], 3600, json_encode([
                    'name' => $user['name'], 'role' => $user['role']
                ]));
            } catch (\Exception $e) {
                LoggerService::warning('Redis session cache failed', ['error' => $e->getMessage()]);
            }

            // Audit log
            $this->auditLog->write($user['id'], 'LOGIN_SUCCESS', 'Login via JWT');

            LoggerService::info('Login success', ['user' => $user['email'], 'role' => $user['role']]);

            echo json_encode([
                'message' => 'Login successful',
                'token'   => $jwt,
                'user'    => [
                    'name' => $user['name'],
                    'role' => $user['role'],
                ]
            ]);
        } else {
            $this->auditLog->write(null, 'LOGIN_FAILED', "Failed attempt for: {$email}");
            LoggerService::warning('Login failed', ['email' => $email]);
            http_response_code(401);
            echo json_encode(['error' => 'Invalid email or password']);
        }
    }

    private function logout(): void {
        $headers    = function_exists('apache_request_headers') ? apache_request_headers() : [];
        $authHeader = $headers['Authorization'] ?? '';
        // Optionally blacklist token in Redis here
        $this->auditLog->write(null, 'LOGOUT', null);
        echo json_encode(['message' => 'Logged out successfully']);
    }
}
