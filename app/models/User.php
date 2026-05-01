<?php
namespace App\Models;

class User {
    private $db;

    public function __construct() {
        $this->db = \Database::getInstance();
    }

    public function findByEmail($email) {
        $stmt = $this->db->prepare("SELECT * FROM users WHERE email = :email");
        $stmt->execute(['email' => $email]);
        return $stmt->fetch();
    }

    public function findByRfid($uid) {
        $stmt = $this->db->prepare("SELECT * FROM users WHERE rfid_uid = :uid");
        $stmt->execute(['uid' => $uid]);
        return $stmt->fetch();
    }

    public function getDashboardStats() {
        // Example stats
        return [
            'total_employees' => $this->db->query("SELECT COUNT(*) FROM users WHERE role = 'Employee'")->fetchColumn(),
            'departments' => $this->db->query("SELECT COUNT(*) FROM departments")->fetchColumn()
        ];
    }
}
