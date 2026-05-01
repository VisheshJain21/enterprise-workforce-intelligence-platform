<?php
namespace App\Middleware;

/**
 * Security middleware: XSS sanitization, secure headers, CSRF helpers.
 */
class SecurityMiddleware {

    /**
     * Set production-grade secure HTTP headers.
     */
    public static function setHeaders(): void {
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('X-XSS-Protection: 1; mode=block');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: geolocation=(), camera=(), microphone=()');
        header("Content-Security-Policy: default-src 'self'; script-src 'self' cdn.jsdelivr.net unpkg.com; style-src 'self' 'unsafe-inline' fonts.googleapis.com cdn.jsdelivr.net unpkg.com; font-src fonts.gstatic.com unpkg.com; img-src 'self' data: ui-avatars.com;");
    }

    /**
     * Sanitize a string to prevent XSS.
     */
    public static function sanitize(string $input): string {
        return htmlspecialchars(strip_tags(trim($input)), ENT_QUOTES, 'UTF-8');
    }

    /**
     * Sanitize all string values in an array recursively.
     */
    public static function sanitizeArray(array $data): array {
        array_walk_recursive($data, function (&$val) {
            if (is_string($val)) {
                $val = self::sanitize($val);
            }
        });
        return $data;
    }

    /**
     * Generate a CSRF token and store it in session.
     */
    public static function generateCsrfToken(): string {
        if (session_status() === PHP_SESSION_NONE) session_start();
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    /**
     * Validate CSRF token from request headers or POST body.
     * NOTE: JWT-protected endpoints skip CSRF (JWT is sufficient).
     */
    public static function verifyCsrf(): void {
        if (session_status() === PHP_SESSION_NONE) session_start();
        $token  = $_SERVER['HTTP_X_CSRF_TOKEN']
               ?? $_POST['csrf_token']
               ?? '';
        $stored = $_SESSION['csrf_token'] ?? '';

        if (!$stored || !hash_equals($stored, $token)) {
            http_response_code(403);
            echo json_encode(['error' => 'CSRF token mismatch']);
            exit();
        }
    }
}
