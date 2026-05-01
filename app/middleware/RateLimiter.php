<?php
namespace App\Middleware;

class RateLimiter {
    /**
     * Simple Redis-backed rate limiter.
     * Falls back gracefully if Redis is unavailable.
     */
    public static function check(string $key, int $maxRequests = 60, int $windowSeconds = 60): void {
        try {
            $redis = \App\Services\RedisService::getClient();
            $hits  = $redis->incr($key);

            if ($hits === 1) {
                $redis->expire($key, $windowSeconds);
            }

            if ($hits > $maxRequests) {
                http_response_code(429);
                header('Retry-After: ' . $windowSeconds);
                echo json_encode([
                    'error'       => 'Too Many Requests',
                    'retry_after' => $windowSeconds
                ]);
                exit();
            }
        } catch (\Exception $e) {
            // Redis unavailable — allow request (graceful degradation)
            error_log('RateLimiter: Redis unavailable — ' . $e->getMessage());
        }
    }

    public static function forIp(int $maxRequests = 60, int $windowSeconds = 60): void {
        $ip  = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        $key = 'rate:' . md5($ip);
        self::check($key, $maxRequests, $windowSeconds);
    }

    public static function forUser(int $userId, int $maxRequests = 120, int $windowSeconds = 60): void {
        $key = 'rate:user:' . $userId;
        self::check($key, $maxRequests, $windowSeconds);
    }
}
