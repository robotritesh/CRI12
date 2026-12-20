
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataFile = path.join(__dirname, 'data.json');
const d = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : {};

let sql = '';
sql += '-- ========================================================\n';
sql += '-- CRI12 CRM COMPLETE MYSQL DATABASE DUMP\n';
sql += '-- Generated on: ' + new Date().toISOString() + '\n';
sql += '-- ========================================================\n\n';
sql += 'CREATE DATABASE IF NOT EXISTS `cri12` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\n';
sql += 'USE `cri12`;\n\n';
sql += 'SET FOREIGN_KEY_CHECKS = 0;\n\n';

const esc = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return isNaN(v) ? 'NULL' : String(v);
  return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'";
};

// 1. users
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `users`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`username\` VARCHAR(100),
  \`number\` VARCHAR(50),
  \`password_hash\` VARCHAR(255),
  \`sip_password_hash\` VARCHAR(255),
  \`role\` VARCHAR(50),
  \`status\` VARCHAR(50) DEFAULT 'Offline',
  \`extension\` VARCHAR(50),
  \`last_active\` BIGINT,
  \`target\` INT DEFAULT 0,
  \`is_on_call\` TINYINT(1) DEFAULT 0,
  \`active_time\` VARCHAR(50) DEFAULT '0h 0m',
  \`active_time_seconds\` INT DEFAULT 0,
  \`idle_since\` BIGINT,
  \`profile_data\` LONGTEXT,
  \`active_time_history\` LONGTEXT,
  \`extra_data\` LONGTEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_users_username\` (\`username\`),
  INDEX \`idx_users_number\` (\`number\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.users && d.users.length) {
  sql += 'INSERT INTO `users` (`id`, `username`, `number`, `password_hash`, `sip_password_hash`, `role`, `status`, `extension`, `last_active`, `target`, `is_on_call`, `active_time`, `active_time_seconds`, `idle_since`, `profile_data`, `active_time_history`, `extra_data`) VALUES\n';
  const uRows = d.users.map(u => {
    return '(' + [
      esc(String(u.id || u.number || u.username)),
      esc(u.username),
      esc(u.number),
      esc(u.password || u.password_hash),
      esc(u.sipPassword || u.sip_password_hash),
      esc(u.role),
      esc(u.status || 'Offline'),
      esc(u.extension || u.ext),
      u.lastActive || 'NULL',
      u.target || 0,
      u.isOnCall ? 1 : 0,
      esc(u.activeTime || '0h 0m'),
      u.activeTimeSeconds || 0,
      u.idleSince || 'NULL',
      esc(JSON.stringify(u.profileData || {})),
      esc(JSON.stringify(u.activeTimeHistory || {})),
      esc(JSON.stringify(u))
    ].join(', ') + ')';
  });
  sql += uRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `username`=VALUES(`username`);\n\n';
}

// 2. contacts
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `contacts`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`contacts\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`name\` VARCHAR(255),
  \`phone\` VARCHAR(50),
  \`email\` VARCHAR(255),
  \`location\` VARCHAR(255),
  \`description\` LONGTEXT,
  \`notes\` LONGTEXT,
  \`status\` VARCHAR(50) DEFAULT 'NEW',
  \`pool\` VARCHAR(50) DEFAULT 'FRESH',
  \`assigned_to\` VARCHAR(100),
  \`source\` VARCHAR(100),
  \`ad_name\` VARCHAR(255),
  \`form_id\` VARCHAR(100),
  \`batch_id\` VARCHAR(100),
  \`approval_status\` VARCHAR(50),
  \`approved_at\` DATETIME,
  \`execution_date\` VARCHAR(50),
  \`expiration_date\` VARCHAR(50),
  \`follow_up_date\` VARCHAR(50),
  \`follow_up_time\` VARCHAR(20),
  \`last_contacted\` DATETIME,
  \`payment_status\` VARCHAR(50),
  \`payment_mode\` VARCHAR(50),
  \`amount\` DECIMAL(12,2),
  \`last_payment_amount\` DECIMAL(12,2),
  \`last_payment_date\` DATETIME,
  \`ai_score\` INT,
  \`ai_priority\` VARCHAR(20),
  \`ai_summary\` TEXT,
  \`ai_analyzed_at\` DATETIME,
  \`calendar_synced\` TINYINT(1) DEFAULT 0,
  \`status_updated_by\` VARCHAR(100),
  \`claimed_at\` DATETIME,
  \`recycled_at\` DATETIME,
  \`reassigned_at\` DATETIME,
  \`recycle_count\` INT DEFAULT 0,
  \`previous_status\` VARCHAR(50),
  \`previous_assigned_to\` VARCHAR(100),
  \`extra_data\` LONGTEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_contacts_phone\` (\`phone\`),
  INDEX \`idx_contacts_pool\` (\`pool\`),
  INDEX \`idx_contacts_status\` (\`status\`),
  INDEX \`idx_contacts_assigned_to\` (\`assigned_to\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.contacts && d.contacts.length) {
  sql += 'INSERT INTO `contacts` (`id`, `name`, `phone`, `email`, `location`, `description`, `notes`, `status`, `pool`, `assigned_to`, `source`, `extra_data`) VALUES\n';
  const cRows = d.contacts.map(c => {
    return '(' + [
      esc(String(c.id)),
      esc(c.name),
      esc(c.phone),
      esc(c.email),
      esc(c.location),
      esc(c.description),
      esc(c.notes),
      esc(c.status || 'NEW'),
      esc(c.pool || 'FRESH'),
      esc(c.assignedTo),
      esc(c.source),
      esc(JSON.stringify(c))
    ].join(', ') + ')';
  });
  sql += cRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);\n\n';
}

// 3. calls
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `calls`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`calls\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`call_timestamp\` DATETIME,
  \`recording_file\` VARCHAR(255),
  \`name\` VARCHAR(255),
  \`phone\` VARCHAR(50),
  \`call_type\` VARCHAR(50),
  \`duration\` VARCHAR(50),
  \`location\` VARCHAR(255),
  \`agent\` VARCHAR(100),
  \`description\` TEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_calls_phone\` (\`phone\`),
  INDEX \`idx_calls_timestamp\` (\`call_timestamp\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.calls && d.calls.length) {
  sql += 'INSERT INTO `calls` (`id`, `recording_file`, `name`, `phone`, `call_type`, `duration`, `location`, `agent`, `description`) VALUES\n';
  const callRows = d.calls.map(c => {
    return '(' + [
      esc(String(c.id)),
      esc(c.recordingFile),
      esc(c.name),
      esc(c.phone),
      esc(c.type || c.call_type),
      esc(c.duration),
      esc(c.location),
      esc(c.agent),
      esc(c.description)
    ].join(', ') + ')';
  });
  sql += callRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `phone`=VALUES(`phone`);\n\n';
}

// 4. teams
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `teams`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`teams\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`name\` VARCHAR(100),
  \`commander\` VARCHAR(100),
  \`assigned_users\` LONGTEXT,
  \`desc_text\` TEXT,
  \`color\` VARCHAR(50),
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.teams && d.teams.length) {
  sql += 'INSERT INTO `teams` (`id`, `name`, `commander`, `assigned_users`, `desc_text`, `color`) VALUES\n';
  const tRows = d.teams.map(t => {
    return '(' + [
      esc(String(t.id)),
      esc(t.name),
      esc(t.commander),
      esc(JSON.stringify(t.assignedUsers || [])),
      esc(t.desc || t.desc_text),
      esc(t.color)
    ].join(', ') + ')';
  });
  sql += tRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);\n\n';
}

// 5. roles
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `roles`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`roles\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`title\` VARCHAR(100),
  \`desc_text\` TEXT,
  \`theme\` VARCHAR(50),
  \`modules\` LONGTEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.roles && d.roles.length) {
  sql += 'INSERT INTO `roles` (`id`, `title`, `desc_text`, `theme`, `modules`) VALUES\n';
  const rRows = d.roles.map(r => {
    return '(' + [
      esc(String(r.id)),
      esc(r.title),
      esc(r.desc || r.desc_text),
      esc(r.theme),
      esc(JSON.stringify(r.modules || []))
    ].join(', ') + ')';
  });
  sql += rRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);\n\n';
}

// 6. chats
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `chats`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`chats\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`sender\` VARCHAR(100),
  \`receiver\` VARCHAR(100),
  \`message\` LONGTEXT,
  \`file_url\` VARCHAR(255),
  \`file_name\` VARCHAR(255),
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.chats && d.chats.length) {
  sql += 'INSERT INTO `chats` (`id`, `sender`, `receiver`, `message`, `file_url`, `file_name`) VALUES\n';
  const chRows = d.chats.map(ch => {
    return '(' + [
      esc(String(ch.id)),
      esc(ch.sender),
      esc(ch.receiver),
      esc(ch.message),
      esc(ch.fileUrl),
      esc(ch.fileName)
    ].join(', ') + ')';
  });
  sql += chRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `sender`=VALUES(`sender`);\n\n';
}

// 7. inbox_messages
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `inbox_messages`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`inbox_messages\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`sender\` VARCHAR(100),
  \`recipient\` VARCHAR(100),
  \`subject\` VARCHAR(255),
  \`message\` LONGTEXT,
  \`attachments\` LONGTEXT,
  \`is_read\` TINYINT(1) DEFAULT 0,
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.inboxMessages && d.inboxMessages.length) {
  sql += 'INSERT INTO `inbox_messages` (`id`, `sender`, `recipient`, `subject`, `message`, `is_read`) VALUES\n';
  const imRows = d.inboxMessages.map(m => {
    return '(' + [
      esc(String(m.id)),
      esc(m.sender),
      esc(m.recipient),
      esc(m.subject),
      esc(m.message),
      m.isRead ? 1 : 0
    ].join(', ') + ')';
  });
  sql += imRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `subject`=VALUES(`subject`);\n\n';
}

// 8. crm_settings
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `crm_settings`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`crm_settings\` (
  \`id\` INT PRIMARY KEY DEFAULT 1,
  \`company_name\` VARCHAR(100),
  \`logo_text\` VARCHAR(20),
  \`subtitle\` VARCHAR(100),
  \`user_subtitle\` VARCHAR(100),
  \`security_code\` VARCHAR(50),
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.crmSettings) {
  sql += 'INSERT INTO `crm_settings` (`id`, `company_name`, `logo_text`, `subtitle`, `user_subtitle`) VALUES (1, ' +
    [esc(d.crmSettings.companyName || 'DEMO'), esc(d.crmSettings.logoText || 'A'), esc(d.crmSettings.subtitle || 'COMMAND CENTER'), esc(d.crmSettings.userSubtitle || 'NETWORK ASSOCIATE')].join(', ') +
    ') ON DUPLICATE KEY UPDATE `company_name`=VALUES(`company_name`);\n\n';
}

// 9. pool_limits
sql += '-- --------------------------------------------------------\n';
sql += '-- Table structure and data for `pool_limits`\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`pool_limits\` (
  \`pool_name\` VARCHAR(50) PRIMARY KEY,
  \`batch_size\` INT DEFAULT 10,
  \`max_total\` INT DEFAULT 600,
  \`max_unread\` INT DEFAULT 10
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

if (d.poolLimits) {
  const plEntries = Object.entries(d.poolLimits);
  if (plEntries.length) {
    sql += 'INSERT INTO `pool_limits` (`pool_name`, `batch_size`, `max_total`, `max_unread`) VALUES\n';
    const plRows = plEntries.map(([name, lim]) => {
      return '(' + [esc(name), lim.batch_size || 10, lim.max_total || 600, lim.max_unread || 10].join(', ') + ')';
    });
    sql += plRows.join(',\n') + ' ON DUPLICATE KEY UPDATE `batch_size`=VALUES(`batch_size`);\n\n';
  }
}

// 10. Additional Tables
sql += '-- --------------------------------------------------------\n';
sql += '-- Auxiliary Tables\n';
sql += '-- --------------------------------------------------------\n';
sql += `CREATE TABLE IF NOT EXISTS \`policies\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`title\` VARCHAR(255),
  \`file_name\` VARCHAR(255),
  \`file_size\` VARCHAR(50),
  \`file_data\` LONGTEXT,
  \`date\` VARCHAR(50),
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`system_logs\` (
  \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
  \`log_id\` VARCHAR(64),
  \`action_type\` VARCHAR(100),
  \`user\` VARCHAR(100),
  \`details\` TEXT,
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_logs_user\` (\`user\`),
  INDEX \`idx_logs_action\` (\`action_type\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`pipeline_custom\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`title\` VARCHAR(100),
  \`color\` VARCHAR(50),
  \`order_index\` INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`automation_rules\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`name\` VARCHAR(255),
  \`trigger_type\` VARCHAR(100),
  \`trigger_value\` VARCHAR(255),
  \`action_type\` VARCHAR(100),
  \`action_value\` VARCHAR(255),
  \`active\` TINYINT(1) DEFAULT 1,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`integrations\` (
  \`service_name\` VARCHAR(50) PRIMARY KEY,
  \`config_data\` LONGTEXT,
  \`is_connected\` TINYINT(1) DEFAULT 0,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`payments\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`contact_id\` VARCHAR(64),
  \`contact_name\` VARCHAR(255),
  \`amount\` DECIMAL(12,2),
  \`payment_mode\` VARCHAR(50),
  \`payment_status\` VARCHAR(50),
  \`notes\` TEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`whatsapp_messages\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`phone\` VARCHAR(50),
  \`name\` VARCHAR(255),
  \`message\` TEXT,
  \`direction\` VARCHAR(20),
  \`is_read\` TINYINT(1) DEFAULT 0,
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`gmail_leads\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`sender_name\` VARCHAR(255),
  \`sender_email\` VARCHAR(255),
  \`subject\` VARCHAR(255),
  \`snippet\` TEXT,
  \`body\` LONGTEXT,
  \`extracted_phone\` VARCHAR(50),
  \`converted_to_contact\` TINYINT(1) DEFAULT 0,
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += `CREATE TABLE IF NOT EXISTS \`hrm_candidates\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`candidate_data\` LONGTEXT,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

sql += 'SET FOREIGN_KEY_CHECKS = 1;\n';
sql += '-- End of CRI12 MySQL Database Dump\n';

const outPath = path.join(__dirname, 'cri12_mysql_database.sql');
fs.writeFileSync(outPath, sql, 'utf8');
console.log('✅ Generated MySQL database dump successfully at:', outPath);
console.log('File size:', (sql.length / 1024).toFixed(1), 'KB');

