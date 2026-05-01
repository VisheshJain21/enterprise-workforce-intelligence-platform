<?php
namespace App\Middleware;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

class AuthMiddleware {
    public static function authenticate() {
        $headers = apache_request_headers();
        $authHeader = $headers['Authorization'] ?? '';

        if (!$authHeader) {
            http_response_code(401);
            echo json_encode(['error' => 'Missing Authorization Header']);
            exit();
        }

        list($jwt) = sscanf($authHeader, 'Bearer %s');

        if (!$jwt) {
            http_response_code(401);
            echo json_encode(['error' => 'Invalid Bearer Token']);
            exit();
        }

        try {
            $secretKey = $_ENV['JWT_SECRET'] ?? 'default_secret';
            $decoded = JWT::decode($jwt, new Key($secretKey, 'HS256'));
            return $decoded->data;
        } catch (\Exception $e) {
            http_response_code(401);
            echo json_encode(['error' => 'Unauthorized: ' . $e->getMessage()]);
            exit();
        }
    }
}
