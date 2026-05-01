-- Database Schema for Enterprise Workforce Intelligence Platform

CREATE DATABASE IF NOT EXISTS workforce_db;
USE workforce_db;

CREATE TABLE `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `rfid_uid` VARCHAR(50) UNIQUE DEFAULT NULL,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) UNIQUE NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('Admin', 'Manager', 'Employee') NOT NULL DEFAULT 'Employee',
    `department_id` INT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE `departments` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL UNIQUE,
    `manager_id` INT DEFAULT NULL,
    FOREIGN KEY (`manager_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
);

ALTER TABLE `users` ADD FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL;

CREATE TABLE `attendance_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `date` DATE NOT NULL,
    `check_in` DATETIME DEFAULT NULL,
    `check_out` DATETIME DEFAULT NULL,
    `status` ENUM('Present', 'Absent', 'Late', 'Half-day') DEFAULT 'Present',
    `notes` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);

CREATE TABLE `tickets` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `creator_id` INT NOT NULL,
    `assigned_to` INT DEFAULT NULL,
    `department_id` INT DEFAULT NULL,
    `title` VARCHAR(255) NOT NULL,
    `description` TEXT NOT NULL,
    `priority` ENUM('Low', 'Medium', 'High', 'Critical') DEFAULT 'Medium',
    `status` ENUM('Open', 'In Progress', 'Closed') DEFAULT 'Open',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`assigned_to`) REFERENCES `users`(`id`) ON DELETE SET NULL,
    FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL
);

CREATE TABLE `reports_metadata` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `generated_by` INT NOT NULL,
    `report_type` VARCHAR(100) NOT NULL,
    `file_path` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`generated_by`) REFERENCES `users`(`id`) ON DELETE CASCADE
);

CREATE TABLE `audit_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT DEFAULT NULL,
    `action` VARCHAR(255) NOT NULL,
    `ip_address` VARCHAR(45) DEFAULT NULL,
    `details` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
);

-- Insert dummy data
INSERT INTO departments (name) VALUES ('Engineering'), ('HR'), ('Sales');

-- Password for admin is 'admin123' (bcrypt)
INSERT INTO users (name, email, password_hash, role, department_id) VALUES 
('System Admin', 'admin@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Admin', 1);
USE workforce_db;

-- Users
INSERT IGNORE INTO users (id, name, email, password_hash, role, department_id) VALUES 
(2, 'John Doe', 'john@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Manager', 2),
(3, 'Aarav Sharma', 'aarav@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Employee', 1),
(4, 'Neha Singh', 'neha@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Employee', 3),
(5, 'Sarah Jenkins', 'sarah@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Employee', 2),
(6, 'Michael Chen', 'michael@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Employee', 1),
(7, 'Priya Patel', 'priya@enterprise.com', '$2y$10$yJRaA152ZTB1iZHGzSMjluUvy1lYEp/jAuMjcIKzu4nc7nB1A9Zca', 'Employee', 3);

-- Attendance Logs
INSERT INTO attendance_logs (user_id, date, check_in, check_out, status) VALUES 
(2, CURDATE(), CONCAT(CURDATE(), ' 08:55:00'), CONCAT(CURDATE(), ' 17:30:00'), 'Present'),
(3, CURDATE(), CONCAT(CURDATE(), ' 09:25:00'), NULL, 'Late'),
(4, CURDATE(), NULL, NULL, 'Absent'),
(5, CURDATE(), CONCAT(CURDATE(), ' 08:45:00'), CONCAT(CURDATE(), ' 17:00:00'), 'Present'),
(6, CURDATE(), CONCAT(CURDATE(), ' 09:05:00'), NULL, 'Late'),
(7, CURDATE(), CONCAT(CURDATE(), ' 08:50:00'), CONCAT(CURDATE(), ' 17:15:00'), 'Present'),
(2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 08:50:00'), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 17:10:00'), 'Present'),
(3, DATE_SUB(CURDATE(), INTERVAL 1 DAY), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 09:00:00'), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 17:00:00'), 'Present'),
(4, DATE_SUB(CURDATE(), INTERVAL 1 DAY), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 08:58:00'), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 17:05:00'), 'Present'),
(6, DATE_SUB(CURDATE(), INTERVAL 1 DAY), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 08:45:00'), CONCAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), ' 18:00:00'), 'Present');

-- Tickets
INSERT INTO tickets (creator_id, assigned_to, department_id, title, description, priority, status) VALUES 
(2, 1, 1, 'VPN Access Issue', 'Unable to connect to the corporate VPN from home network.', 'High', 'Open'),
(5, 2, 2, 'Payroll Delay Concern', 'I have not received this months payroll deposit yet.', 'Medium', 'In Progress'),
(3, 1, 1, 'System Login Error', 'Getting 500 internal server error when logging into the sales portal.', 'Critical', 'Open'),
(4, 2, 2, 'Leave Approval Pending', 'Waiting for approval for my planned vacation next week.', 'Low', 'Closed'),
(7, 1, 1, 'New Laptop Request', 'Current machine is overheating and crashing frequently.', 'Medium', 'Open');
