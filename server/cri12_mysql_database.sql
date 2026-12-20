-- ========================================================
-- CRI12 CRM COMPLETE MYSQL DATABASE DUMP
-- Generated on: 2026-11-03T10:13:31.627Z
-- ========================================================

CREATE DATABASE IF NOT EXISTS `cri12` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `cri12`;

SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------------
-- Table structure and data for `users`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) PRIMARY KEY,
  `username` VARCHAR(100),
  `number` VARCHAR(50),
  `password_hash` VARCHAR(255),
  `sip_password_hash` VARCHAR(255),
  `role` VARCHAR(50),
  `status` VARCHAR(50) DEFAULT 'Offline',
  `extension` VARCHAR(50),
  `last_active` BIGINT,
  `target` INT DEFAULT 0,
  `is_on_call` TINYINT(1) DEFAULT 0,
  `active_time` VARCHAR(50) DEFAULT '0h 0m',
  `active_time_seconds` INT DEFAULT 0,
  `idle_since` BIGINT,
  `profile_data` LONGTEXT,
  `active_time_history` LONGTEXT,
  `extra_data` LONGTEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_users_username` (`username`),
  INDEX `idx_users_number` (`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `users` (`id`, `username`, `number`, `password_hash`, `sip_password_hash`, `role`, `status`, `extension`, `last_active`, `target`, `is_on_call`, `active_time`, `active_time_seconds`, `idle_since`, `profile_data`, `active_time_history`, `extra_data`) VALUES
('1781586991810', 'LEENA LODHI', 'leena_lodhi', 'leena@123', NULL, 'Team Leader', 'Team Leader', '1001', 1792748984446, 144000, 0, '0h 7m', 441, 1788337119188, '{"reportingTo":"","department":"","joiningDate":"","qualification":"","panNumber":"","aadharNumber":"","fathersName":"","mothersName":"","dob":"","personalEmail":"","emergencyNumber":"","address":""}', '{"2026-09-02":181,"2026-09-03":3273,"2026-09-07":4051,"2026-10-20":7889,"2026-10-21":931,"2026-10-23":441}', '{"id":1781586991810,"username":"LEENA LODHI","number":"leena_lodhi","status":"Team Leader","password":"leena@123","extension":"1001","sipPassword":"","lastActive":1792748984446,"target":"144000","isOnCall":false,"profileData":{"reportingTo":"","department":"","joiningDate":"","qualification":"","panNumber":"","aadharNumber":"","fathersName":"","mothersName":"","dob":"","personalEmail":"","emergencyNumber":"","address":""},"activeTimeHistory":{"2026-09-02":181,"2026-09-03":3273,"2026-09-07":4051,"2026-10-20":7889,"2026-10-21":931,"2026-10-23":441},"activeTime":"0h 7m","activeTimeSeconds":441,"idleSince":1788337119188,"role":"Team Leader"}'),
('1781587069397', 'KAJAL RAJPUT', 'kajal_rajput', 'kajal@123', NULL, 'Business Associate', 'Business Associate', '1005', 1792826531046, 120000, 0, '0h 38m', 2319, 1788342323072, '{}', '{"2026-09-02":75,"2026-09-03":142,"2026-09-07":3197,"2026-10-08":2980,"2026-10-21":0,"2026-10-22":925,"2026-10-24":2319}', '{"id":1781587069397,"username":"KAJAL RAJPUT","number":"kajal_rajput","status":"Business Associate","password":"kajal@123","extension":"1005","sipPassword":"","lastActive":1792826531046,"isOnCall":false,"activeTimeHistory":{"2026-09-02":75,"2026-09-03":142,"2026-09-07":3197,"2026-10-08":2980,"2026-10-21":0,"2026-10-22":925,"2026-10-24":2319},"activeTime":"0h 38m","activeTimeSeconds":2319,"idleSince":1788342323072,"role":"Business Associate","target":"120000"}'),
('1781589453304', 'DIVYA BHATI', 'divya_bhati', 'divya@123', NULL, 'Assistant Manager', 'Assistant Manager', '1003', 1788417879215, 120000, 0, '0h 8m', 490, 1788417389807, '{}', '{"2026-09-03":490}', '{"id":1781589453304,"username":"DIVYA BHATI","number":"divya_bhati","status":"Assistant Manager","password":"divya@123","extension":"1003","sipPassword":"","lastActive":1788417879215,"activeTimeHistory":{"2026-09-03":490},"activeTime":"0h 8m","activeTimeSeconds":490,"isOnCall":false,"target":"120000","idleSince":1788417389807,"role":"Assistant Manager"}'),
('1781589712191', 'AMBIKA KOUSHAL', 'ambika_koushal', 'ambika@123', NULL, 'Business Associate', 'Business Associate', '1010', 1784191147130, 120000, 0, '0h 0m', 0, NULL, '{}', '{}', '{"id":1781589712191,"username":"AMBIKA KOUSHAL","number":"ambika_koushal","status":"Business Associate","password":"ambika@123","extension":"1010","sipPassword":"","lastActive":1784191147130,"activeTimeHistory":{},"activeTime":"0h 0m","activeTimeSeconds":0,"isOnCall":false,"role":"Business Associate","target":"120000"}'),
('1781589781777', 'VAISHALI RAJPUT', 'vaishali_rajput', 'vaishali@123', NULL, 'Business Associate', 'Business Associate', '1007', 1788745214914, 120000, 0, '0h 1m', 90, 1788745124905, '{}', '{"2026-09-07":90}', '{"id":1781589781777,"username":"VAISHALI RAJPUT","number":"vaishali_rajput","status":"Business Associate","password":"vaishali@123","extension":"1007","sipPassword":"","lastActive":1788745214914,"activeTimeHistory":{"2026-09-07":90},"activeTime":"0h 1m","activeTimeSeconds":90,"isOnCall":false,"idleSince":1788745124905,"role":"Business Associate","target":"120000"}'),
('1782116215298', 'Uma Lodhi', 'uma_lodhi', 'uma@123', NULL, 'Business Associate', 'Business Associate', '1008', 1784468768244, 120000, 0, '0h 23m', 1430, NULL, '{}', '{}', '{"id":1782116215298,"username":"Uma Lodhi","number":"uma_lodhi","status":"Business Associate","password":"uma@123","extension":"1008","sipPassword":"","lastActive":1784468768244,"activeTimeHistory":{},"activeTime":"0h 23m","activeTimeSeconds":1430,"isOnCall":false,"role":"Business Associate","target":"120000"}'),
('1782116603828', 'Kranti Rajpal ', 'kranti_rajpal', 'kranti@123', NULL, 'ASSISTANT MANAGER', 'ASSISTANT MANAGER', '1013', 1787717744908, 120000, 0, '0h 7m', 455, NULL, '{}', '{}', '{"id":1782116603828,"username":"Kranti Rajpal ","number":"kranti_rajpal","status":"ASSISTANT MANAGER","password":"kranti@123","extension":"1013","sipPassword":"","target":"120000","lastActive":1787717744908,"activeTimeHistory":{},"activeTimeSeconds":455,"activeTime":"0h 7m","isOnCall":false,"role":"ASSISTANT MANAGER"}'),
('1782795882569', 'Nilima Mohta ', 'nilima_mohta', 'nilima@123', NULL, 'Manager', 'Manager', '1009', 1784460426009, 0, 0, '0h 12m', 772, NULL, '{}', '{}', '{"id":1782795882569,"username":"Nilima Mohta ","number":"nilima_mohta","status":"Manager","password":"nilima@123","extension":"1009","target":"0","sipPassword":"","lastActive":1784460426009,"activeTimeHistory":{},"activeTimeSeconds":772,"activeTime":"0h 12m","role":"Manager"}'),
('1782817420415', 'Himanshi_Jain', 'himanshi_jain', 'himanshi@123', NULL, 'HR Manager', 'HR Manager', '0000', 1791444030554, 0, 0, '0h 0m', 45, 1791443985521, '{}', '{"2026-10-08":45}', '{"id":1782817420415,"username":"Himanshi_Jain","number":"himanshi_jain","status":"HR Manager","password":"himanshi@123","extension":"0000","target":"0","sipPassword":"","activeTimeHistory":{"2026-10-08":45},"lastActive":1791444030554,"activeTimeSeconds":45,"activeTime":"0h 0m","isOnCall":false,"idleSince":1791443985521,"role":"HR Manager"}'),
('1782817502808', 'Yashika_Jaswani', 'yashika_jaswani', 'yashika@123', NULL, 'HR EXECUTIVE', 'HR EXECUTIVE', '0000', 1784465261399, 0, 0, '0h 36m', 2165, NULL, '{}', '{}', '{"id":1782817502808,"username":"Yashika_Jaswani","number":"yashika_jaswani","status":"HR EXECUTIVE","password":"yashika@123","extension":"0000","target":"0","sipPassword":"","lastActive":1784465261399,"activeTimeHistory":{},"activeTime":"0h 36m","activeTimeSeconds":2165,"role":"HR EXECUTIVE"}'),
('1783167367884', 'Rashmi Phate', 'rashmi_phate', 'rashmi@123', NULL, 'Business Associate', 'Business Associate', '1006', 1784615956784, 120000, 0, '0h 29m', 1759, NULL, '{}', '{}', '{"id":1783167367884,"username":"Rashmi Phate","number":"rashmi_phate","status":"Business Associate","password":"rashmi@123","extension":"1006","target":"120000","sipPassword":"","activeTimeHistory":{},"lastActive":1784615956784,"activeTimeSeconds":1759,"activeTime":"0h 29m","isOnCall":false,"role":"Business Associate"}'),
('1783167450542', 'Laxmi Gurjar', 'laxmi_gurjar', 'laxmi@123', NULL, 'Business Associate', 'Business Associate', '1014', 1783482943087, 40000, 1, '0h 0m', 0, NULL, '{}', '{}', '{"id":1783167450542,"username":"Laxmi Gurjar","number":"laxmi_gurjar","status":"Business Associate","password":"laxmi@123","extension":"1014","target":"40000","sipPassword":"","activeTimeHistory":{},"lastActive":1783482943087,"activeTimeSeconds":0,"activeTime":"0h 0m","isOnCall":true,"role":"Business Associate"}'),
('1784635866037', 'SYSTEM ADMIN', 'admin', 'admin', NULL, 'Admin', 'Admin', '1025', 1793623954176, 0, 0, '0h 20m', 1247, 1792564619037, '{}', '{"2026-09-01":14485,"2026-09-02":7031,"2026-09-03":3499,"2026-09-07":10571,"2026-10-06":2883,"2026-10-07":7435,"2026-10-08":15325,"2026-10-09":5510,"2026-10-13":13949,"2026-10-19":2958,"2026-10-20":7989,"2026-10-21":13160,"2026-10-22":480,"2026-10-23":3794,"2026-10-24":397,"2026-10-26":6111,"2026-10-27":2392,"2026-10-29":3272,"2026-11-02":1247}', '{"id":1784635866037,"username":"SYSTEM ADMIN","number":"admin","status":"Admin","password":"admin","extension":"1025","sipPassword":"","lastActive":1793623954176,"target":"0","isOnCall":false,"activeTimeHistory":{"2026-09-01":14485,"2026-09-02":7031,"2026-09-03":3499,"2026-09-07":10571,"2026-10-06":2883,"2026-10-07":7435,"2026-10-08":15325,"2026-10-09":5510,"2026-10-13":13949,"2026-10-19":2958,"2026-10-20":7989,"2026-10-21":13160,"2026-10-22":480,"2026-10-23":3794,"2026-10-24":397,"2026-10-26":6111,"2026-10-27":2392,"2026-10-29":3272,"2026-11-02":1247},"activeTime":"0h 20m","activeTimeSeconds":1247,"profileData":{},"idleSince":1792564619037,"role":"Admin"}'),
('1792576437281', 'SANDHYA SANDHYA', 'sandhya_sandhya', 'sandhya@123', NULL, 'Business Associate', 'Business Associate', '1016', NULL, 120000, 0, '0h 0m', 0, NULL, '{}', '{}', '{"id":1792576437281,"password":"sandhya@123","extension":"1016","number":"sandhya_sandhya","target":"120000","username":"SANDHYA SANDHYA","role":"Business Associate","status":"Business Associate"}') ON DUPLICATE KEY UPDATE `username`=VALUES(`username`);

-- --------------------------------------------------------
-- Table structure and data for `contacts`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `contacts` (
  `id` VARCHAR(64) PRIMARY KEY,
  `name` VARCHAR(255),
  `phone` VARCHAR(50),
  `email` VARCHAR(255),
  `location` VARCHAR(255),
  `description` LONGTEXT,
  `notes` LONGTEXT,
  `status` VARCHAR(50) DEFAULT 'NEW',
  `pool` VARCHAR(50) DEFAULT 'FRESH',
  `assigned_to` VARCHAR(100),
  `source` VARCHAR(100),
  `ad_name` VARCHAR(255),
  `form_id` VARCHAR(100),
  `batch_id` VARCHAR(100),
  `approval_status` VARCHAR(50),
  `approved_at` DATETIME,
  `execution_date` VARCHAR(50),
  `expiration_date` VARCHAR(50),
  `follow_up_date` VARCHAR(50),
  `follow_up_time` VARCHAR(20),
  `last_contacted` DATETIME,
  `payment_status` VARCHAR(50),
  `payment_mode` VARCHAR(50),
  `amount` DECIMAL(12,2),
  `last_payment_amount` DECIMAL(12,2),
  `last_payment_date` DATETIME,
  `ai_score` INT,
  `ai_priority` VARCHAR(20),
  `ai_summary` TEXT,
  `ai_analyzed_at` DATETIME,
  `calendar_synced` TINYINT(1) DEFAULT 0,
  `status_updated_by` VARCHAR(100),
  `claimed_at` DATETIME,
  `recycled_at` DATETIME,
  `reassigned_at` DATETIME,
  `recycle_count` INT DEFAULT 0,
  `previous_status` VARCHAR(50),
  `previous_assigned_to` VARCHAR(100),
  `extra_data` LONGTEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_contacts_phone` (`phone`),
  INDEX `idx_contacts_pool` (`pool`),
  INDEX `idx_contacts_status` (`status`),
  INDEX `idx_contacts_assigned_to` (`assigned_to`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `contacts` (`id`, `name`, `phone`, `email`, `location`, `description`, `notes`, `status`, `pool`, `assigned_to`, `source`, `extra_data`) VALUES
('1792748766670', 'rd', '7894561230', NULL, 'indore', 'paid', NULL, 'SALES ORDER', 'FRESH', 'LEENA LODHI', NULL, '{"id":1792748766670,"name":"rd","phone":"7894561230","location":"indore","description":"paid","status":"SALES ORDER","amount":"250000","paymentMode":"Full Payment","executionDate":"2026-10-23","assignedTo":"LEENA LODHI","approvalStatus":"APPROVED","approvedAt":"2026-10-23T09:49:53.295Z","updatedAt":"2026-10-23T09:49:53.313Z","aiAnalyzedAt":"2026-10-27T11:22:33.779Z"}') ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- --------------------------------------------------------
-- Table structure and data for `calls`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `calls` (
  `id` VARCHAR(64) PRIMARY KEY,
  `call_timestamp` DATETIME,
  `recording_file` VARCHAR(255),
  `name` VARCHAR(255),
  `phone` VARCHAR(50),
  `call_type` VARCHAR(50),
  `duration` VARCHAR(50),
  `location` VARCHAR(255),
  `agent` VARCHAR(100),
  `description` TEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_calls_phone` (`phone`),
  INDEX `idx_calls_timestamp` (`call_timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `calls` (`id`, `recording_file`, `name`, `phone`, `call_type`, `duration`, `location`, `agent`, `description`) VALUES
('1792670914613', NULL, 'Manual Dial', '+919893424422', 'OUTGOING', '00:00', 'System Dial', 'SYSTEM ADMIN', 'Extension Call'),
('1792564619061', NULL, 'Manual Dial', '9302959264', 'OUTGOING', '00:12', 'System Dial', 'SYSTEM ADMIN', 'Extension Call'),
('1792564588730', NULL, 'Manual Dial', '9302959264', 'OUTGOING', '00:11', 'System Dial', 'SYSTEM ADMIN', 'Extension Call'),
('1792564178491', NULL, 'Manual Dial', '9302959264', 'OUTGOING', '00:18', 'System Dial', 'SYSTEM ADMIN', 'Extension Call'),
('1792564136774', NULL, 'Manual Dial', '9302959264', 'OUTGOING', '00:20', 'System Dial', 'SYSTEM ADMIN', 'Extension Call'),
('1787677763642', NULL, 'Manual Dial', '9893424422', 'OUTGOING', '00:19', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787676886507', NULL, 'Manual Dial', '9893424422', 'OUTGOING', '00:04', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787357513510', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'SYSTEM ADMIN', 'Missed call'),
('1787356650516', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'LEENA LODHI', 'Missed call'),
('1787356568121', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'SYSTEM ADMIN', 'Missed call'),
('1787354090675', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'LEENA LODHI', 'Missed call'),
('1787354075167', 'sample.wav', 'Manual Dial', '9893424422', 'OUTGOING', '00:02', 'System Dial', 'LEENA LODHI', 'Auto-recorded call'),
('1787354033806', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'SYSTEM ADMIN', 'Missed call'),
('1787342558342', '1787342558342.webm', '+919893424422', '+919893424422', 'INCOMING', '00:01', 'System Received', 'SYSTEM ADMIN', 'Answered call'),
('1787342275077', '1787342275077.webm', '+919893424422', '+919893424422', 'INCOMING', '00:03', 'System Received', 'SYSTEM ADMIN', 'Answered call'),
('1787342247044', '1787342247044.webm', 'Manual Dial', '9893424422', 'OUTGOING', '00:02', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787342155982', '1787342155982.webm', '+919893424422', '+919893424422', 'INCOMING', '00:05', 'System Received', 'SYSTEM ADMIN', 'Answered call'),
('1787342061241', '1787342061241.webm', 'Manual Dial', '9893424422', 'OUTGOING', '00:12', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787341760331', '1787341760331.webm', '+919893424422', '+919893424422', 'INCOMING', '00:03', 'System Received', 'SYSTEM ADMIN', 'Answered call'),
('1787341578098', 'sample.wav', 'Manual Dial', '9893424422', 'OUTGOING', '02:08', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787341355936', '1787341355936.webm', 'Manual Dial', '9893424422', 'OUTGOING', '00:02', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787340771465', '1787340771465.webm', 'Manual Dial', '9893424422', 'OUTGOING', '00:01', 'System Dial', 'SYSTEM ADMIN', 'Auto-recorded call'),
('1787340617473', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'SYSTEM ADMIN', 'Missed call'),
('1787340597852', NULL, '+919893424422', '+919893424422', 'INCOMING', '00:00', 'Missed', 'SYSTEM ADMIN', 'Missed call') ON DUPLICATE KEY UPDATE `phone`=VALUES(`phone`);

-- --------------------------------------------------------
-- Table structure and data for `teams`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `teams` (
  `id` VARCHAR(64) PRIMARY KEY,
  `name` VARCHAR(100),
  `commander` VARCHAR(100),
  `assigned_users` LONGTEXT,
  `desc_text` TEXT,
  `color` VARCHAR(50),
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `teams` (`id`, `name`, `commander`, `assigned_users`, `desc_text`, `color`) VALUES
('T1791897227672', 'MANAGER', 'NILIMA MOHTA ', '["divya_bhati","kranti_rajpal"]', NULL, NULL),
('T1792579468840', 'ASSISTANT MANAGER', 'KRANTI RAJPAL ', '["leena_lodhi","uma_lodhi","rashmi_phate","laxmi_gurjar"]', NULL, NULL),
('T1792579572329', 'ASSISTANT MANAGER', 'DIVYA BHATI', '["ambika_koushal","kajal_rajput","vaishali_rajput"]', NULL, NULL),
('T1792579911749', 'TEAM LEADER', 'LEENA LODHI', '["sandhya_sandhya"]', NULL, NULL) ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- --------------------------------------------------------
-- Table structure and data for `roles`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id` VARCHAR(64) PRIMARY KEY,
  `title` VARCHAR(100),
  `desc_text` TEXT,
  `theme` VARCHAR(50),
  `modules` LONGTEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `roles` (`id`, `title`, `desc_text`, `theme`, `modules`) VALUES
('admin', 'Admin', 'Total system override', 'admin', '["LEADS","CLIENTS","CONTACTS","VOICE BOX","ADMIN CONTROL","SETTINGS","FOLLOW UPS","DETAILS","FREE TRIALS","SALES ORDERS","MIS","MAILBOX","SMS BOX","POLICIES","REPORTS","MISSED CALLS","MONITORING","BLACKLIST","LOGS","STATUS","ADMIN: USERS","ADMIN: TEAMS","ADMIN: ROLES","ADMIN: TERMINAL","ADMIN: SYSTEM","ADMIN: COMMS","ADMIN: LEADS","ADMIN: LOGS","HRM","ACTIVE TIME"]'),
('ba', 'BUSINESS ASSOCIATE', 'Sales and client interaction', 'ba', '["LEADS","CONTACTS","FOLLOW UPS","FREE TRIALS","SALES ORDERS","VOICE BOX","MISSED CALLS","MAILBOX","STATUS","BLACKLIST","LOGS","DETAILS","ACTIVE TIME","POLICIES"]'),
('tl', 'TEAM LEADER', 'Supervision and oversight', 'tl', '["LEADS","CLIENTS","CONTACTS","VOICE BOX","FOLLOW UPS","FREE TRIALS","MAILBOX","STATUS","MISSED CALLS","LOGS","ACTIVE TIME","MONITORING","SALES ORDERS","POLICIES"]'),
('mgr', 'MANAGER', 'Departmental management and strategy', 'mgr', '["LEADS","CLIENTS","CONTACTS","VOICE BOX","FOLLOW UPS","FREE TRIALS","SALES ORDERS","MIS","MAILBOX","REPORTS","MISSED CALLS","MONITORING","LOGS","STATUS","BLACKLIST","POLICIES","DETAILS","ACTIVE TIME"]'),
('hr', 'HR EXECUTIVE', 'Human resources and recruitment', 'hr', '["MAILBOX","LOGS","HRM","ADMIN: USERS","ADMIN: TEAMS","ADMIN: SYSTEM","ADMIN: ROLES","ADMIN: TERMINAL","ACTIVE TIME","DETAILS","REPORTS","ADMIN CONTROL","MONITORING","SETTINGS"]'),
('hr-manager', 'HR MANAGER', 'HR MANAGER', 'ba', '["LEADS","CLIENTS","CONTACTS","FOLLOW UPS","FREE TRIALS","STATUS","MAILBOX","ADMIN CONTROL","SETTINGS","MIS","REPORTS","HRM","ADMIN: ROLES","ADMIN: TEAMS","ADMIN: USERS","ADMIN: TERMINAL","ADMIN: SYSTEM","ADMIN: COMMS","ADMIN: LOGS","POLICIES","DETAILS","LOGS","ACTIVE TIME","SALES ORDERS","MONITORING","VOICE BOX","ALL USER LOGS"]'),
('assistant-manager', 'ASSISTANT MANAGER', 'ASSISTANT MANAGER', 'ba', '["LEADS","CLIENTS","CONTACTS","FOLLOW UPS","FREE TRIALS","SALES ORDERS","STATUS","VOICE BOX","MAILBOX","SMS BOX","MISSED CALLS","MONITORING","LOGS","POLICIES","DETAILS","ACTIVE TIME"]') ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);

-- --------------------------------------------------------
-- Table structure and data for `chats`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `chats` (
  `id` VARCHAR(64) PRIMARY KEY,
  `sender` VARCHAR(100),
  `receiver` VARCHAR(100),
  `message` LONGTEXT,
  `file_url` VARCHAR(255),
  `file_name` VARCHAR(255),
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `chats` (`id`, `sender`, `receiver`, `message`, `file_url`, `file_name`) VALUES
('1782637541262', NULL, NULL, NULL, NULL, NULL),
('1782645291341', NULL, NULL, NULL, NULL, NULL),
('1782650273926', NULL, NULL, NULL, NULL, NULL),
('1788255920070', NULL, NULL, NULL, NULL, NULL),
('1788255934145', NULL, NULL, NULL, NULL, NULL),
('1788340027637', NULL, NULL, NULL, NULL, NULL),
('1788764655402', NULL, NULL, NULL, NULL, NULL) ON DUPLICATE KEY UPDATE `sender`=VALUES(`sender`);

-- --------------------------------------------------------
-- Table structure and data for `inbox_messages`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inbox_messages` (
  `id` VARCHAR(64) PRIMARY KEY,
  `sender` VARCHAR(100),
  `recipient` VARCHAR(100),
  `subject` VARCHAR(255),
  `message` LONGTEXT,
  `attachments` LONGTEXT,
  `is_read` TINYINT(1) DEFAULT 0,
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `inbox_messages` (`id`, `sender`, `recipient`, `subject`, `message`, `is_read`) VALUES
('1792748858413', 'LEENA LODHI', NULL, 'Request for Early Departure - LEENA LODHI', NULL, 1),
('1792571561206', 'SYSTEM ADMIN', NULL, 'Application for Half Day Leave - SYSTEM ADMIN', NULL, 1),
('1788337146400', 'LEENA LODHI', NULL, 'Application for Half Day Leave - LEENA LODHI', NULL, 1) ON DUPLICATE KEY UPDATE `subject`=VALUES(`subject`);

-- --------------------------------------------------------
-- Table structure and data for `crm_settings`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `crm_settings` (
  `id` VARCHAR(64) PRIMARY KEY,
  `company_name` VARCHAR(100) DEFAULT 'DEMO',
  `logo_text` VARCHAR(20) DEFAULT 'A',
  `subtitle` VARCHAR(100) DEFAULT 'COMMAND CENTER',
  `user_subtitle` VARCHAR(100) DEFAULT 'NETWORK ASSOCIATE',
  `logo_image` VARCHAR(255) DEFAULT '/hero.png?v=2',
  `security_code` VARCHAR(50) DEFAULT '0926',
  `settings_json` LONGTEXT,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `crm_settings` (`id`, `company_name`, `logo_text`, `subtitle`, `user_subtitle`, `logo_image`, `security_code`, `settings_json`) 
VALUES ('default', 'DEMO', 'A', 'COMMAND CENTER', 'NETWORK ASSOCIATE', '/hero.png?v=2', '0926', '{"companyName":"DEMO","logoText":"A","subtitle":"COMMAND CENTER","userSubtitle":"NETWORK ASSOCIATE","logoImage":"/hero.png?v=2"}') 
ON DUPLICATE KEY UPDATE `company_name`=VALUES(`company_name`), `settings_json`=VALUES(`settings_json`);

CREATE TABLE IF NOT EXISTS `monthly_security_state` (
  `id` VARCHAR(64) PRIMARY KEY,
  `unlocked_month` VARCHAR(20),
  `unlocked_by` VARCHAR(100),
  `unlocked_at` DATETIME
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------
-- Table structure and data for `pool_limits`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pool_limits` (
  `pool_name` VARCHAR(50) PRIMARY KEY,
  `batch_size` INT DEFAULT 10,
  `max_total` INT DEFAULT 600,
  `max_unread` INT DEFAULT 10
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `pool_limits` (`pool_name`, `batch_size`, `max_total`, `max_unread`) VALUES
('FRESH', 10, 600, 10),
('POTENTIAL', 10, 600, 10),
('PRIME', 10, 600, 10),
('NINJA', 10, 600, 10),
('DIGITAL', 10, 600, 10) ON DUPLICATE KEY UPDATE `batch_size`=VALUES(`batch_size`);

-- --------------------------------------------------------
-- Auxiliary Tables
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `policies` (
  `id` VARCHAR(64) PRIMARY KEY,
  `title` VARCHAR(255),
  `file_name` VARCHAR(255),
  `file_size` VARCHAR(50),
  `file_data` LONGTEXT,
  `date` VARCHAR(50),
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `system_logs` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `log_id` VARCHAR(64),
  `action_type` VARCHAR(100),
  `user` VARCHAR(100),
  `details` TEXT,
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_logs_user` (`user`),
  INDEX `idx_logs_action` (`action_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `pipeline_custom` (
  `id` VARCHAR(64) PRIMARY KEY,
  `title` VARCHAR(100),
  `color` VARCHAR(50),
  `order_index` INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `automation_rules` (
  `id` VARCHAR(64) PRIMARY KEY,
  `name` VARCHAR(255),
  `trigger_type` VARCHAR(100),
  `trigger_value` VARCHAR(255),
  `action_type` VARCHAR(100),
  `action_value` VARCHAR(255),
  `active` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `integrations` (
  `service_name` VARCHAR(50) PRIMARY KEY,
  `config_data` LONGTEXT,
  `is_connected` TINYINT(1) DEFAULT 0,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` VARCHAR(64) PRIMARY KEY,
  `contact_id` VARCHAR(64),
  `contact_name` VARCHAR(255),
  `amount` DECIMAL(12,2),
  `payment_mode` VARCHAR(50),
  `payment_status` VARCHAR(50),
  `notes` TEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `whatsapp_messages` (
  `id` VARCHAR(64) PRIMARY KEY,
  `phone` VARCHAR(50),
  `name` VARCHAR(255),
  `message` TEXT,
  `direction` VARCHAR(20),
  `is_read` TINYINT(1) DEFAULT 0,
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `gmail_leads` (
  `id` VARCHAR(64) PRIMARY KEY,
  `sender_name` VARCHAR(255),
  `sender_email` VARCHAR(255),
  `subject` VARCHAR(255),
  `snippet` TEXT,
  `body` LONGTEXT,
  `extracted_phone` VARCHAR(50),
  `converted_to_contact` TINYINT(1) DEFAULT 0,
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `hrm_candidates` (
  `id` VARCHAR(64) PRIMARY KEY,
  `candidate_data` LONGTEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------
-- Table structure for table `blacklist`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `blacklist` (
  `id` VARCHAR(64) PRIMARY KEY,
  `number` VARCHAR(100) NOT NULL,
  `name` VARCHAR(255) DEFAULT NULL,
  `reason` TEXT DEFAULT NULL,
  `date` VARCHAR(100) DEFAULT NULL,
  `is_unlocked` TINYINT(1) DEFAULT 0,
  `blacklist_data` LONGTEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_blacklist_number` (`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;
-- End of CRI12 MySQL Database Dump
