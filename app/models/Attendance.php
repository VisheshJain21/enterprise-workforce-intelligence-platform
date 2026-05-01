<?php
namespace App\Models;

class Attendance {
    private $db;

    public function __construct() {
        $this->db = \Database::getInstance();
    }

    /**
     * Auto check-in / check-out with late detection and duplicate prevention.
     */
    public function logAttendance(int $userId): array {
        $date = date('Y-m-d');
        $now  = date('Y-m-d H:i:s');

        $stmt = $this->db->prepare(
            "SELECT * FROM attendance_logs WHERE user_id = :user_id AND date = :date"
        );
        $stmt->execute(['user_id' => $userId, 'date' => $date]);
        $record = $stmt->fetch();

        if (!$record) {
            // ── Check In ─────────────────────────────────────────────────────
            $status = (date('H:i') > '09:30') ? 'Late' : 'Present';
            $insert = $this->db->prepare(
                "INSERT INTO attendance_logs (user_id, date, check_in, status)
                 VALUES (:user_id, :date, :now, :status)"
            );
            $insert->execute(['user_id' => $userId, 'date' => $date, 'now' => $now, 'status' => $status]);
            return ['status' => 'Checked In', 'time' => $now, 'state' => $status];

        } elseif (empty($record['check_out'])) {
            // ── Duplicate prevention (< 60 seconds) ──────────────────────────
            if (time() - strtotime($record['check_in']) < 60) {
                return ['status' => 'Ignored', 'message' => 'Duplicate scan within 60 seconds'];
            }
            // ── Check Out ────────────────────────────────────────────────────
            $update = $this->db->prepare(
                "UPDATE attendance_logs SET check_out = :now WHERE id = :id"
            );
            $update->execute(['now' => $now, 'id' => $record['id']]);
            return ['status' => 'Checked Out', 'time' => $now];

        } else {
            return ['status' => 'Completed', 'message' => 'Already checked out for today'];
        }
    }

    /**
     * Fetch the 50 most recent attendance logs (joined with user + dept).
     */
    public function getRecentLogs(int $limit = 50): array {
        $stmt = $this->db->prepare(
            "SELECT a.id, a.date, a.check_in, a.check_out, a.status,
                    u.name, u.email,
                    d.name AS department
             FROM   attendance_logs a
             JOIN   users       u ON a.user_id      = u.id
             LEFT JOIN departments d ON u.department_id = d.id
             ORDER BY a.created_at DESC
             LIMIT :lim"
        );
        $stmt->bindValue(':lim', $limit, \PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    /**
     * Aggregate stats for the dashboard.
     */
    public function getDailyStats(): array {
        $today = date('Y-m-d');

        $present = $this->db->prepare(
            "SELECT COUNT(*) FROM attendance_logs WHERE date = :d AND status IN ('Present','Late')"
        );
        $present->execute(['d' => $today]);

        $late = $this->db->prepare(
            "SELECT COUNT(*) FROM attendance_logs WHERE date = :d AND status = 'Late'"
        );
        $late->execute(['d' => $today]);

        $total = $this->db->query("SELECT COUNT(*) FROM users WHERE role != 'Admin'")->fetchColumn();

        return [
            'total_employees' => (int) $total,
            'present_today'   => (int) $present->fetchColumn(),
            'late_today'      => (int) $late->fetchColumn(),
        ];
    }
}
