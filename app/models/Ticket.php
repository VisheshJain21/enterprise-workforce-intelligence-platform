<?php
namespace App\Models;

class Ticket {
    private $db;

    public function __construct() {
        $this->db = \Database::getInstance();
    }

    public function getAll(): array {
        $stmt = $this->db->query("
            SELECT t.*,
                   u.name  AS creator_name,
                   d.name  AS department_name
            FROM   tickets t
            LEFT JOIN users       u ON t.creator_id     = u.id
            LEFT JOIN departments d ON t.department_id  = d.id
            ORDER BY t.created_at DESC
            LIMIT 100
        ");
        return $stmt->fetchAll();
    }

    public function create(int $creatorId, string $title, string $description, ?int $deptId, string $priority = 'Medium'): int {
        $stmt = $this->db->prepare("
            INSERT INTO tickets (creator_id, department_id, title, description, priority, status)
            VALUES (:creator_id, :dept_id, :title, :description, :priority, 'Open')
        ");
        $stmt->execute([
            'creator_id'  => $creatorId,
            'dept_id'     => $deptId,
            'title'       => mb_substr($title, 0, 255),
            'description' => mb_substr($description, 0, 5000),
            'priority'    => in_array($priority, ['Low','Medium','High','Critical']) ? $priority : 'Medium',
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function updateStatus(int $ticketId, string $status): bool {
        $allowed = ['Open', 'In Progress', 'Closed'];
        if (!in_array($status, $allowed)) return false;
        $stmt = $this->db->prepare("UPDATE tickets SET status = :status WHERE id = :id");
        return $stmt->execute(['status' => $status, 'id' => $ticketId]);
    }
}
