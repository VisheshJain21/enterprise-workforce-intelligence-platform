<?php
namespace App\Models;

/**
 * AuditLog — writes to audit_logs table and optionally to Monolog.
 */
class AuditLog {
    private $db;

    public function __construct() {
        $this->db = \Database::getInstance();
    }

    /**
     * Write an audit entry. All string inputs are sanitized.
     */
    public function write(?int $userId, string $action, ?string $details = null, ?string $ip = null): void {
        $ip = $ip ?? ($_SERVER['REMOTE_ADDR'] ?? 'unknown');

        try {
            $stmt = $this->db->prepare(
                "INSERT INTO audit_logs (user_id, action, ip_address, details)
                 VALUES (:user_id, :action, :ip, :details)"
            );
            $stmt->execute([
                'user_id' => $userId,
                'action'  => mb_substr($action, 0, 255),
                'ip'      => mb_substr($ip, 0, 45),
                'details' => $details ? mb_substr($details, 0, 5000) : null,
            ]);
        } catch (\Exception $e) {
            error_log('AuditLog write failed: ' . $e->getMessage());
        }
    }

    /**
     * Fetch recent audit entries for admin review.
     */
    public function getRecent(int $limit = 100): array {
        $stmt = $this->db->prepare(
            "SELECT al.*, u.name as user_name
             FROM audit_logs al
             LEFT JOIN users u ON al.user_id = u.id
             ORDER BY al.created_at DESC
             LIMIT :limit"
        );
        $stmt->bindValue(':limit', $limit, \PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
