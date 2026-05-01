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
