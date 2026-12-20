import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

// Pure MySQL Database Integration - no flat json database
const SQL_DUMP_FILE = path.join(__dirname, 'cri12_mysql_database.sql');

const DB_CONFIG = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'NewRootPass@2026',
  database: process.env.DB_NAME || 'cri12',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000
};

let pool = null;
let isConnected = false;
let initPromise = null;

// Datetime formatting helpers
export const toDatetime = (val) => {
  if (!val) return null;
  try {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 19).replace('T', ' ');
  } catch {
    return null;
  }
};

export const toDate = (val) => {
  if (!val) return null;
  try {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  } catch {
    return null;
  }
};

// Safe JSON parse
export const safeJson = (val, fallback = null) => {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

// Fallback in-memory storage if MySQL is unreachable during development
let fallbackMemory = {
  contacts: [],
  users: [],
  calls: [],
  teams: [],
  chats: [],
  policies: [],
  systemLogs: [],
  inboxMessages: [],
  roles: [],
  integrations: {},
  pipeline: [],
  automationRules: [],
  payments: [],
  googleLeads: [],
  gmailLeads: [],
  crmSettings: { companyName: 'DEMO', logoText: 'A', subtitle: 'COMMAND CENTER', userSubtitle: 'NETWORK ASSOCIATE' },
  monthlySecurityState: { unlockedMonth: null, unlockedBy: null, unlockedAt: null },
  poolLimits: {
    'FRESH': { batch_size: 10, max_total: 600, max_unread: 10 },
    'POTENTIAL': { batch_size: 10, max_total: 600, max_unread: 10 },
    'PRIME': { batch_size: 10, max_total: 600, max_unread: 10 },
    'NINJA': { batch_size: 10, max_total: 600, max_unread: 10 },
    'DIGITAL': { batch_size: 10, max_total: 600, max_unread: 10 }
  },
  whatsappMessages: [],
  hrmCandidates: [],
  blacklist: [],
  sipTrunks: [
    {
      id: 'trunk-1',
      server: '',
      carrier: 'Open Vox',
      trunkName: 'GSM248',
      trunkIp: '192.168.1.248',
      userName: '',
      password: '',
      createdAt: '2026-11-23'
    }
  ],
  callingExtensions: [
    { id: 'ext-1001', server: '', trunkName: 'GSM248', didNumber: '1001', extension: '1001', password: '1001', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1002', server: '', trunkName: 'GSM248', didNumber: '1002', extension: '1002', password: '1002', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1003', server: '', trunkName: 'GSM248', didNumber: '1003', extension: '1003', password: '1003', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1004', server: '', trunkName: 'GSM248', didNumber: '1004', extension: '1004', password: '1004', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1005', server: '', trunkName: 'GSM248', didNumber: '1005', extension: '1005', password: '1005', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1006', server: '', trunkName: 'GSM248', didNumber: '1006', extension: '1006', password: '1006', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1007', server: '', trunkName: 'GSM248', didNumber: '1007', extension: '1007', password: '1007', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1008', server: '', trunkName: 'GSM248', didNumber: '1008', extension: '1008', password: '1008', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1009', server: '', trunkName: 'GSM248', didNumber: '1009', extension: '1009', password: '1009', recording: true, createdAt: '2026-11-24' },
    { id: 'ext-1010', server: '', trunkName: 'GSM248', didNumber: '1010', extension: '1010', password: '1010', recording: true, createdAt: '2026-11-24' }
  ]
};

// Seed fallback memory from backup for resilient local offline development
if (fs.existsSync(path.join(__dirname, 'data.json.bak'))) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json.bak'), 'utf8'));
    fallbackMemory = { ...fallbackMemory, ...raw };
  } catch (e) {
    // Ignore non-fatal error
  }
}

export const persistFallbackMemory = () => {
  try {
    fs.writeFileSync(path.join(__dirname, 'data.json.bak'), JSON.stringify(fallbackMemory, null, 2), 'utf8');
  } catch (e) {
    // Ignore non-fatal error
  }
};

// Pure MySQL Database Architecture
// All data queries, inserts, updates, and deletes are executed against MySQL tables

// Ensure tables exist in MySQL
async function ensureTables(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) PRIMARY KEY,
      username VARCHAR(100),
      number VARCHAR(50),
      password_hash VARCHAR(255),
      sip_password_hash VARCHAR(255),
      role VARCHAR(50),
      status VARCHAR(50) DEFAULT 'Offline',
      extension VARCHAR(50),
      last_active BIGINT,
      target INT DEFAULT 0,
      is_on_call TINYINT(1) DEFAULT 0,
      active_time VARCHAR(50) DEFAULT '0h 0m',
      active_time_seconds INT DEFAULT 0,
      idle_since BIGINT,
      profile_data LONGTEXT,
      active_time_history LONGTEXT,
      extra_data LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_users_username (username),
      INDEX idx_users_number (number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS contacts (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255),
      phone VARCHAR(50),
      email VARCHAR(255),
      location VARCHAR(255),
      description LONGTEXT,
      notes LONGTEXT,
      status VARCHAR(50) DEFAULT 'NEW',
      pool VARCHAR(50) DEFAULT 'FRESH',
      assigned_to VARCHAR(100),
      source VARCHAR(100),
      ad_name VARCHAR(255),
      form_id VARCHAR(100),
      batch_id VARCHAR(100),
      approval_status VARCHAR(50),
      approved_at DATETIME,
      execution_date VARCHAR(50),
      expiration_date VARCHAR(50),
      follow_up_date VARCHAR(50),
      follow_up_time VARCHAR(20),
      last_contacted DATETIME,
      payment_status VARCHAR(50),
      payment_mode VARCHAR(50),
      amount DECIMAL(12,2),
      last_payment_amount DECIMAL(12,2),
      last_payment_date DATETIME,
      ai_score INT,
      ai_priority VARCHAR(20),
      ai_summary TEXT,
      ai_analyzed_at DATETIME,
      calendar_synced TINYINT(1) DEFAULT 0,
      status_updated_by VARCHAR(100),
      claimed_at DATETIME,
      recycled_at DATETIME,
      reassigned_at DATETIME,
      recycle_count INT DEFAULT 0,
      previous_status VARCHAR(50),
      previous_assigned_to VARCHAR(100),
      extra_data LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_contacts_phone (phone),
      INDEX idx_contacts_pool (pool),
      INDEX idx_contacts_status (status),
      INDEX idx_contacts_assigned_to (assigned_to),
      INDEX idx_contacts_batch_id (batch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS calls (
      id VARCHAR(64) PRIMARY KEY,
      call_timestamp DATETIME,
      recording_file VARCHAR(255),
      name VARCHAR(255),
      phone VARCHAR(50),
      call_type VARCHAR(50),
      duration VARCHAR(50),
      location VARCHAR(255),
      agent VARCHAR(100),
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_calls_phone (phone),
      INDEX idx_calls_timestamp (call_timestamp)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS teams (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(100),
      unit VARCHAR(100),
      commander VARCHAR(100),
      nodes INT DEFAULT 0,
      assigned_users LONGTEXT,
      status VARCHAR(50),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(100),
      description TEXT,
      theme VARCHAR(50),
      modules LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS chats (
      id VARCHAR(64) PRIMARY KEY,
      sender_id VARCHAR(100),
      sender_name VARCHAR(100),
      receiver_id VARCHAR(100),
      receiver_name VARCHAR(100),
      message_text LONGTEXT,
      message_timestamp DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_chats_sender (sender_id),
      INDEX idx_chats_receiver (receiver_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS inbox_messages (
      id VARCHAR(64) PRIMARY KEY,
      recipient VARCHAR(255),
      to_addr VARCHAR(255),
      cc VARCHAR(255),
      subject VARCHAR(255),
      body LONGTEXT,
      attachments LONGTEXT,
      sender VARCHAR(100),
      message_date VARCHAR(100),
      is_read TINYINT(1) DEFAULT 0,
      status VARCHAR(50),
      is_starred TINYINT(1) DEFAULT 0,
      read_by LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS policies (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(255),
      content LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS system_logs (
      id VARCHAR(64) PRIMARY KEY,
      log_timestamp DATETIME,
      action_type VARCHAR(100),
      action VARCHAR(100),
      user VARCHAR(100),
      details LONGTEXT,
      ip_address VARCHAR(100),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_logs_timestamp (log_timestamp)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS pool_limits (
      pool_name VARCHAR(50) PRIMARY KEY,
      batch_size INT DEFAULT 10,
      max_total INT DEFAULT 600,
      max_unread INT DEFAULT 10,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS crm_settings (
      id VARCHAR(64) PRIMARY KEY,
      company_name VARCHAR(100) DEFAULT 'DEMO',
      logo_text VARCHAR(20) DEFAULT 'A',
      subtitle VARCHAR(100) DEFAULT 'COMMAND CENTER',
      user_subtitle VARCHAR(100) DEFAULT 'NETWORK ASSOCIATE',
      logo_image VARCHAR(255) DEFAULT '/hero.png?v=2',
      security_code VARCHAR(50) DEFAULT '0926',
      settings_json LONGTEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS monthly_security_state (
      id VARCHAR(64) PRIMARY KEY,
      unlocked_month VARCHAR(20),
      unlocked_by VARCHAR(100),
      unlocked_at DATETIME
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS pipeline_custom (
      id VARCHAR(64) PRIMARY KEY,
      stages LONGTEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS automation_rules (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255),
      trigger_event VARCHAR(100),
      trigger_value VARCHAR(255),
      action VARCHAR(100),
      action_value VARCHAR(255),
      active TINYINT(1) DEFAULT 1,
      conditions LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS integrations (
      provider VARCHAR(100) PRIMARY KEY,
      config LONGTEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS payments (
      id VARCHAR(64) PRIMARY KEY,
      event VARCHAR(100),
      amount DECIMAL(12,2) DEFAULT 0,
      currency VARCHAR(10) DEFAULT 'INR',
      status VARCHAR(50),
      customer_name VARCHAR(255),
      customer_email VARCHAR(255),
      customer_phone VARCHAR(50),
      description TEXT,
      method VARCHAR(50),
      manual TINYINT(1) DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS whatsapp_messages (
      id VARCHAR(100) PRIMARY KEY,
      from_number VARCHAR(50),
      to_number VARCHAR(50),
      profile_name VARCHAR(255),
      message_text LONGTEXT,
      message_type VARCHAR(50),
      direction VARCHAR(20),
      status VARCHAR(50),
      is_read TINYINT(1) DEFAULT 0,
      agent_name VARCHAR(100),
      message_timestamp DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS gmail_leads (
      id VARCHAR(64) PRIMARY KEY,
      from_email VARCHAR(255),
      name VARCHAR(255),
      subject VARCHAR(255),
      body LONGTEXT,
      received_at DATETIME,
      status VARCHAR(50) DEFAULT 'unread',
      converted_to_contact TINYINT(1) DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS hrm_candidates (
      id VARCHAR(64) PRIMARY KEY,
      candidate_data LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS blacklist (
      id VARCHAR(64) PRIMARY KEY,
      number VARCHAR(100),
      name VARCHAR(255),
      reason TEXT,
      date VARCHAR(100),
      is_unlocked TINYINT(1) DEFAULT 0,
      blacklist_data LONGTEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_blacklist_number (number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS sip_trunks (
      id VARCHAR(64) PRIMARY KEY,
      server VARCHAR(100),
      carrier VARCHAR(100),
      trunk_name VARCHAR(100),
      trunk_ip VARCHAR(100),
      user_name VARCHAR(100),
      password VARCHAR(100),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

// Auto seed initial data if MySQL tables are empty
async function autoMigrateIfEmpty(conn) {
  try {
    const [[{ uCount }]] = await conn.query('SELECT COUNT(*) AS uCount FROM users');
    if (uCount === 0 && fs.existsSync(SQL_DUMP_FILE)) {
      console.log('[MySQL] Initializing database from cri12_mysql_database.sql...');
      const sqlDump = fs.readFileSync(SQL_DUMP_FILE, 'utf8');
      const statements = sqlDump
        .split(/;\s*[\r\n]+/m)
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--') && !s.toLowerCase().startsWith('create database') && !s.toLowerCase().startsWith('use '));
      for (const stmt of statements) {
        try {
          await conn.query(stmt);
        } catch (e) {
          // Non-fatal if already exists
        }
      }
      console.log('✅ [MySQL] Database seeded successfully from SQL dump.');
      return;
    }

    if (uCount === 0 && fallbackMemory.users?.length > 0) {
      console.log(`[DB Migration] Migrating ${fallbackMemory.users.length} users to MySQL...`);
      for (const u of fallbackMemory.users) {
        await conn.query(`
          INSERT IGNORE INTO users 
            (id, username, number, password_hash, sip_password_hash, role, status, extension, last_active, target, is_on_call, active_time, active_time_seconds, idle_since, profile_data, active_time_history, extra_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          String(u.id || u.number || u.username),
          u.username || null,
          u.number || null,
          u.password || u.password_hash || null,
          u.sipPassword || u.sip_password_hash || null,
          u.role || null,
          u.status || 'Offline',
          u.extension || u.ext || null,
          u.lastActive || null,
          u.target || 0,
          u.isOnCall ? 1 : 0,
          u.activeTime || '0h 0m',
          u.activeTimeSeconds || 0,
          u.idleSince || null,
          JSON.stringify(u.profileData || {}),
          JSON.stringify(u.activeTimeHistory || {}),
          JSON.stringify(u)
        ]);
      }
      console.log('✅ Users migrated successfully.');
    }

    if (cCount === 0 && fallbackMemory.contacts?.length > 0) {
      console.log(`[DB Migration] Migrating ${fallbackMemory.contacts.length} contacts to MySQL...`);
      for (const c of fallbackMemory.contacts) {
        await conn.query(`
          INSERT IGNORE INTO contacts 
            (id, name, phone, email, location, description, notes, status, pool, assigned_to, source, ad_name, form_id, batch_id, approval_status, approved_at, execution_date, expiration_date, follow_up_date, follow_up_time, last_contacted, payment_status, payment_mode, amount, last_payment_amount, last_payment_date, ai_score, ai_priority, ai_summary, ai_analyzed_at, calendar_synced, status_updated_by, claimed_at, recycled_at, reassigned_at, recycle_count, previous_status, previous_assigned_to, extra_data, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          String(c.id),
          c.name || null,
          c.phone || null,
          c.email || null,
          c.location || null,
          c.description || null,
          c.notes || null,
          c.status || 'NEW',
          c.pool || 'FRESH',
          c.assignedTo || null,
          c.source || null,
          c.adName || null,
          c.formId || null,
          c.batchId || null,
          c.approvalStatus || null,
          toDatetime(c.approvedAt),
          c.executionDate || null,
          c.expirationDate || null,
          c.followUpDate || null,
          c.followUpTime || null,
          toDatetime(c.lastContacted),
          c.paymentStatus || null,
          c.paymentMode || null,
          c.amount || null,
          c.lastPaymentAmount || null,
          toDatetime(c.lastPaymentDate),
          c.aiScore || null,
          c.aiPriority || null,
          c.aiSummary || null,
          toDatetime(c.aiAnalyzedAt),
          c.calendarSynced ? 1 : 0,
          c.statusUpdatedBy || null,
          toDatetime(c.claimedAt),
          toDatetime(c.recycledAt),
          toDatetime(c.reassignedAt),
          c.recycleCount || 0,
          c.previousStatus || null,
          c.previousAssignedTo || null,
          JSON.stringify(c),
          toDatetime(c.createdAt) || new Date(),
          toDatetime(c.updatedAt) || new Date()
        ]);
      }
      console.log('✅ Contacts migrated successfully.');
    }

    // Migrate other entities if empty
    const [[{ rCount }]] = await conn.query('SELECT COUNT(*) AS rCount FROM roles');
    if (rCount === 0 && fallbackMemory.roles?.length > 0) {
      for (const r of fallbackMemory.roles) {
        await conn.query('INSERT IGNORE INTO roles (id, title, description, theme, modules) VALUES (?, ?, ?, ?, ?)',
          [r.id, r.title, r.desc || r.description, r.theme, JSON.stringify(r.modules || [])]);
      }
    }

    const [[{ tCount }]] = await conn.query('SELECT COUNT(*) AS tCount FROM teams');
    if (tCount === 0 && fallbackMemory.teams?.length > 0) {
      for (const t of fallbackMemory.teams) {
        await conn.query('INSERT IGNORE INTO teams (id, name, unit, commander, nodes, assigned_users, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [t.id, t.name, t.unit || null, t.commander || 'UNASSIGNED', t.nodes || 0, JSON.stringify(t.assignedUsers || []), t.status || 'Active']);
      }
    }

    const [[{ callCount }]] = await conn.query('SELECT COUNT(*) AS callCount FROM calls');
    if (callCount === 0 && fallbackMemory.calls?.length > 0) {
      for (const c of fallbackMemory.calls) {
        await conn.query('INSERT IGNORE INTO calls (id, call_timestamp, recording_file, name, phone, call_type, duration, location, agent, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [String(c.id), toDatetime(c.timestamp), c.recordingFile || null, c.name || null, c.phone || null, c.callType || c.type || null, c.duration || null, c.location || null, c.agent || null, c.description || null]);
      }
    }

    const [[{ chatCount }]] = await conn.query('SELECT COUNT(*) AS chatCount FROM chats');
    if (chatCount === 0 && fallbackMemory.chats?.length > 0) {
      for (const c of fallbackMemory.chats) {
        await conn.query('INSERT IGNORE INTO chats (id, sender_id, sender_name, receiver_id, receiver_name, message_text, message_timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [String(c.id), c.senderId || null, c.senderName || null, c.receiverId || null, c.receiverName || null, c.text || c.messageText || null, toDatetime(c.timestamp) || new Date()]);
      }
    }

    const [[{ inboxCount }]] = await conn.query('SELECT COUNT(*) AS inboxCount FROM inbox_messages');
    if (inboxCount === 0 && fallbackMemory.inboxMessages?.length > 0) {
      for (const m of fallbackMemory.inboxMessages) {
        await conn.query('INSERT IGNORE INTO inbox_messages (id, recipient, to_addr, cc, subject, body, attachments, sender, message_date, is_read, status, is_starred, read_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [String(m.id), m.recipient || m.to || null, m.to || m.recipient || null, m.cc || null, m.subject || null, m.body || null, JSON.stringify(m.attachments || []), m.sender || null, m.date || null, m.isRead ? 1 : 0, m.status || null, m.isStarred ? 1 : 0, JSON.stringify(m.readBy || [])]);
      }
    }

    const [[{ pCount }]] = await conn.query('SELECT COUNT(*) AS pCount FROM pool_limits');
    if (pCount === 0 && fallbackMemory.poolLimits) {
      for (const [poolName, limit] of Object.entries(fallbackMemory.poolLimits)) {
        await conn.query('INSERT IGNORE INTO pool_limits (pool_name, batch_size, max_total, max_unread) VALUES (?, ?, ?, ?)',
          [poolName, limit.batch_size || 10, limit.max_total || 600, limit.max_unread || 10]);
      }
    }

    const [[{ sCount }]] = await conn.query('SELECT COUNT(*) AS sCount FROM crm_settings WHERE id = "default"');
    if (sCount === 0 && fallbackMemory.crmSettings) {
      await conn.query('INSERT IGNORE INTO crm_settings (id, settings_json) VALUES (?, ?)',
        ['default', JSON.stringify(fallbackMemory.crmSettings)]);
    }

  } catch (err) {
    console.error('[DB Migration Error]', err.message);
  }
}

let hasLoggedFailure = false;

// Connect and initialize
export async function initDB() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      if (!hasLoggedFailure) {
        console.log(`[DB] Attempting MySQL connection to ${DB_CONFIG.host}:${DB_CONFIG.port} as ${DB_CONFIG.user}...`);
      }
      pool = mysql.createPool(DB_CONFIG);

      const conn = await pool.getConnection();
      console.log('✅ [DB] Connected to MySQL database:', DB_CONFIG.database);

      await ensureTables(conn);
      await autoMigrateIfEmpty(conn);

      conn.release();
      isConnected = true;
      hasLoggedFailure = false;
      return true;
    } catch (err) {
      if (!hasLoggedFailure) {
        console.warn(`⚠️ [DB] MySQL connection to ${DB_CONFIG.host}:${DB_CONFIG.port} failed (${err.code || err.message}).`);
        console.warn('⚠️ [DB] Server will operate using in-memory state with auto-reconnect retry.');
        hasLoggedFailure = true;
      }
      isConnected = false;

      // Periodic retry in background every 30 seconds
      setTimeout(() => {
        initPromise = null;
        initDB().catch(() => {});
      }, 30000);

      return false;
    }
  })();

  return initPromise;
}

export function isDbConnected() {
  return isConnected;
}

// =================== DATA ACCESS LAYER ===================

// Helper to map DB contact row to client contact format
function mapContactRow(row) {
  if (!row) return null;
  const extra = safeJson(row.extra_data, {});
  return {
    ...extra,
    id: isNaN(Number(row.id)) ? row.id : Number(row.id),
    name: row.name || '',
    phone: row.phone || '',
    email: row.email || '',
    location: row.location || '',
    description: row.description || '',
    notes: row.notes || '',
    status: row.status || 'NEW',
    pool: row.pool || 'FRESH',
    assignedTo: row.assigned_to || '',
    source: row.source || '',
    adName: row.ad_name || '',
    formId: row.form_id || '',
    batchId: row.batch_id || '',
    approvalStatus: row.approval_status || '',
    approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : null,
    executionDate: row.execution_date || null,
    expirationDate: row.expiration_date || null,
    followUpDate: row.follow_up_date || null,
    followUpTime: row.follow_up_time || null,
    lastContacted: row.last_contacted ? new Date(row.last_contacted).toISOString() : null,
    paymentStatus: row.payment_status || '',
    paymentMode: row.payment_mode || '',
    amount: row.amount !== null ? Number(row.amount) : null,
    lastPaymentAmount: row.last_payment_amount !== null ? Number(row.last_payment_amount) : null,
    lastPaymentDate: row.last_payment_date ? new Date(row.last_payment_date).toISOString() : null,
    aiScore: row.ai_score,
    aiPriority: row.ai_priority,
    aiSummary: row.ai_summary,
    aiAnalyzedAt: row.ai_analyzed_at ? new Date(row.ai_analyzed_at).toISOString() : null,
    calendarSynced: !!row.calendar_synced,
    statusUpdatedBy: row.status_updated_by || '',
    claimedAt: row.claimed_at ? new Date(row.claimed_at).toISOString() : null,
    recycledAt: row.recycled_at ? new Date(row.recycled_at).toISOString() : null,
    reassignedAt: row.reassigned_at ? new Date(row.reassigned_at).toISOString() : null,
    recycleCount: row.recycle_count || 0,
    previousStatus: row.previous_status || null,
    previousAssignedTo: row.previous_assigned_to || null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

// Helper to map DB user row to client user format
function mapUserRow(row) {
  if (!row) return null;
  const extra = safeJson(row.extra_data, {});
  const profileData = safeJson(row.profile_data, {});
  const activeTimeHistory = safeJson(row.active_time_history, {});
  return {
    ...extra,
    id: isNaN(Number(row.id)) ? row.id : Number(row.id),
    username: row.username || '',
    number: row.number || '',
    password: row.password_hash || '',
    password_hash: row.password_hash || '',
    sipPassword: row.sip_password_hash || '',
    role: row.role || '',
    status: row.status || 'Offline',
    extension: row.extension || '',
    lastActive: row.last_active ? Number(row.last_active) : null,
    target: row.target || 0,
    isOnCall: !!row.is_on_call,
    activeTime: row.active_time || '0h 0m',
    activeTimeSeconds: row.active_time_seconds || 0,
    idleSince: row.idle_since ? Number(row.idle_since) : null,
    profileData,
    activeTimeHistory
  };
}

// ---------------- CONTACTS ----------------
export async function getContacts() {
  if (!isConnected) return fallbackMemory.contacts || [];
  try {
    const [rows] = await pool.query('SELECT * FROM contacts ORDER BY created_at DESC');
    const result = rows.map(mapContactRow);
    fallbackMemory.contacts = result;
    return result;
  } catch (err) {
    console.error('[DB.getContacts Error]', err.message);
    return fallbackMemory.contacts || [];
  }
}

export async function saveContacts(contactsArray) {
  fallbackMemory.contacts = contactsArray;
  if (!isConnected) return;
  try {
    for (const c of contactsArray) {
      await saveContact(c);
    }
  } catch (err) {
    console.error('[DB.saveContacts Error]', err.message);
  }
}

export async function saveContact(c) {
  if (!c || !c.id) return;
  // Update fallback memory
  const idx = fallbackMemory.contacts.findIndex(item => String(item.id) === String(c.id));
  if (idx !== -1) fallbackMemory.contacts[idx] = { ...fallbackMemory.contacts[idx], ...c };
  else fallbackMemory.contacts.unshift(c);
  persistFallbackMemory();

  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO contacts 
        (id, name, phone, email, location, description, notes, status, pool, assigned_to, source, ad_name, form_id, batch_id, approval_status, approved_at, execution_date, expiration_date, follow_up_date, follow_up_time, last_contacted, payment_status, payment_mode, amount, last_payment_amount, last_payment_date, ai_score, ai_priority, ai_summary, ai_analyzed_at, calendar_synced, status_updated_by, claimed_at, recycled_at, reassigned_at, recycle_count, previous_status, previous_assigned_to, extra_data, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        phone = VALUES(phone),
        email = VALUES(email),
        location = VALUES(location),
        description = VALUES(description),
        notes = VALUES(notes),
        status = VALUES(status),
        pool = VALUES(pool),
        assigned_to = VALUES(assigned_to),
        source = VALUES(source),
        ad_name = VALUES(ad_name),
        form_id = VALUES(form_id),
        batch_id = VALUES(batch_id),
        approval_status = VALUES(approval_status),
        approved_at = VALUES(approved_at),
        execution_date = VALUES(execution_date),
        expiration_date = VALUES(expiration_date),
        follow_up_date = VALUES(follow_up_date),
        follow_up_time = VALUES(follow_up_time),
        last_contacted = VALUES(last_contacted),
        payment_status = VALUES(payment_status),
        payment_mode = VALUES(payment_mode),
        amount = VALUES(amount),
        last_payment_amount = VALUES(last_payment_amount),
        last_payment_date = VALUES(last_payment_date),
        ai_score = VALUES(ai_score),
        ai_priority = VALUES(ai_priority),
        ai_summary = VALUES(ai_summary),
        ai_analyzed_at = VALUES(ai_analyzed_at),
        calendar_synced = VALUES(calendar_synced),
        status_updated_by = VALUES(status_updated_by),
        claimed_at = VALUES(claimed_at),
        recycled_at = VALUES(recycled_at),
        reassigned_at = VALUES(reassigned_at),
        recycle_count = VALUES(recycle_count),
        previous_status = VALUES(previous_status),
        previous_assigned_to = VALUES(previous_assigned_to),
        extra_data = VALUES(extra_data),
        updated_at = NOW()
    `, [
      String(c.id),
      c.name || null,
      c.phone || null,
      c.email || null,
      c.location || null,
      c.description || null,
      c.notes || null,
      c.status || 'NEW',
      c.pool || 'FRESH',
      c.assignedTo || null,
      c.source || null,
      c.adName || null,
      c.formId || null,
      c.batchId || null,
      c.approvalStatus || null,
      toDatetime(c.approvedAt),
      c.executionDate || null,
      c.expirationDate || null,
      c.followUpDate || null,
      c.followUpTime || null,
      toDatetime(c.lastContacted),
      c.paymentStatus || null,
      c.paymentMode || null,
      c.amount || null,
      c.lastPaymentAmount || null,
      toDatetime(c.lastPaymentDate),
      c.aiScore || null,
      c.aiPriority || null,
      c.aiSummary || null,
      toDatetime(c.aiAnalyzedAt),
      c.calendarSynced ? 1 : 0,
      c.statusUpdatedBy || null,
      toDatetime(c.claimedAt),
      toDatetime(c.recycledAt),
      toDatetime(c.reassignedAt),
      c.recycleCount || 0,
      c.previousStatus || null,
      c.previousAssignedTo || null,
      JSON.stringify(c),
      toDatetime(c.createdAt) || new Date(),
      toDatetime(c.updatedAt) || new Date()
    ]);
  } catch (err) {
    console.error('[DB.saveContact Error]', err.message);
  }
}

export async function deleteContact(id) {
  fallbackMemory.contacts = fallbackMemory.contacts.filter(c => String(c.id) !== String(id));
  persistFallbackMemory();
  if (!isConnected) return true;
  try {
    await pool.query('DELETE FROM contacts WHERE id = ?', [String(id)]);
    return true;
  } catch (err) {
    console.error('[DB.deleteContact Error]', err.message);
    return false;
  }
}

export async function deleteContactsByPool(poolName) {
  if (poolName === 'UNUSED DATA') {
    fallbackMemory.contacts = fallbackMemory.contacts.filter(c => {
      if (!c.assignedTo || c.assignedTo.trim() === '') return true;
      const s = (c.status || '').toUpperCase();
      return s && s !== 'NEW' && s !== 'UNREAD';
    });
  } else {
    fallbackMemory.contacts = fallbackMemory.contacts.filter(c => c.pool !== poolName);
  }

  if (!isConnected) return;
  try {
    if (poolName === 'UNUSED DATA') {
      await pool.query('DELETE FROM contacts WHERE (assigned_to IS NOT NULL AND assigned_to != "") AND (status IS NULL OR status = "" OR UPPER(status) IN ("NEW", "UNREAD"))');
    } else {
      await pool.query('DELETE FROM contacts WHERE pool = ?', [poolName]);
    }
  } catch (err) {
    console.error('[DB.deleteContactsByPool Error]', err.message);
  }
}

export async function deleteContactsByBatch(batchId) {
  fallbackMemory.contacts = fallbackMemory.contacts.filter(c => c.batchId !== batchId);
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM contacts WHERE batch_id = ?', [batchId]);
  } catch (err) {
    console.error('[DB.deleteContactsByBatch Error]', err.message);
  }
}

// ---------------- USERS ----------------
export async function getUsers() {
  if (!isConnected) return fallbackMemory.users || [];
  try {
    const [rows] = await pool.query('SELECT * FROM users ORDER BY created_at ASC');
    const result = rows.map(mapUserRow);
    fallbackMemory.users = result;
    return result;
  } catch (err) {
    console.error('[DB.getUsers Error]', err.message);
    return fallbackMemory.users || [];
  }
}

export async function saveUser(u) {
  if (!u) return;
  const targetId = String(u.id || u.number || u.username);
  const idx = fallbackMemory.users.findIndex(item => String(item.id) === targetId || item.number === targetId || item.username === targetId);
  if (idx !== -1) fallbackMemory.users[idx] = { ...fallbackMemory.users[idx], ...u };
  else fallbackMemory.users.push(u);

  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO users 
        (id, username, number, password_hash, sip_password_hash, role, status, extension, last_active, target, is_on_call, active_time, active_time_seconds, idle_since, profile_data, active_time_history, extra_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        username = VALUES(username),
        number = VALUES(number),
        password_hash = COALESCE(VALUES(password_hash), password_hash),
        sip_password_hash = COALESCE(VALUES(sip_password_hash), sip_password_hash),
        role = VALUES(role),
        status = VALUES(status),
        extension = VALUES(extension),
        last_active = VALUES(last_active),
        target = VALUES(target),
        is_on_call = VALUES(is_on_call),
        active_time = VALUES(active_time),
        active_time_seconds = VALUES(active_time_seconds),
        idle_since = VALUES(idle_since),
        profile_data = VALUES(profile_data),
        active_time_history = VALUES(active_time_history),
        extra_data = VALUES(extra_data),
        updated_at = NOW()
    `, [
      targetId,
      u.username || null,
      u.number || null,
      u.password || u.password_hash || null,
      u.sipPassword || u.sip_password_hash || null,
      u.role || null,
      u.status || 'Offline',
      u.extension || u.ext || null,
      u.lastActive || null,
      u.target || 0,
      u.isOnCall ? 1 : 0,
      u.activeTime || '0h 0m',
      u.activeTimeSeconds || 0,
      u.idleSince || null,
      JSON.stringify(u.profileData || {}),
      JSON.stringify(u.activeTimeHistory || {}),
      JSON.stringify(u)
    ]);
  } catch (err) {
    console.error('[DB.saveUser Error]', err.message);
  }
}

export async function deleteUser(id) {
  const targetId = decodeURIComponent(String(id));
  fallbackMemory.users = fallbackMemory.users.filter(u => String(u.id) !== targetId && String(u.number) !== targetId && (u.username || '').toLowerCase() !== targetId.toLowerCase());
  if (!isConnected) return true;
  try {
    await pool.query('DELETE FROM users WHERE id = ? OR number = ? OR LOWER(username) = LOWER(?)', [targetId, targetId, targetId]);
    return true;
  } catch (err) {
    console.error('[DB.deleteUser Error]', err.message);
    return false;
  }
}

// ---------------- CALLS ----------------
export async function getCalls() {
  const cleanPhone10 = (p) => {
    if (!p) return '';
    const d = String(p).replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : String(p);
  };

  if (!isConnected) {
    const seen = new Set();
    const unique = [];
    for (const c of (fallbackMemory.calls || [])) {
      const idKey = String(c.id);
      if (!seen.has(idKey)) {
        seen.add(idKey);
        const cleanedPhone = cleanPhone10(c.phone || c.name);
        const cleanedName = (c.name && cleanPhone10(c.name) !== c.name && /^\+?\d+$/.test(c.name)) ? cleanedPhone : c.name;
        unique.push({
          ...c,
          phone: cleanedPhone || c.phone,
          name: cleanedName || c.name
        });
      }
    }
    fallbackMemory.calls = unique;
    return unique;
  }
  try {
    const [rows] = await pool.query('SELECT * FROM calls ORDER BY call_timestamp DESC');
    return rows.map(r => {
      const cleanedPhone = cleanPhone10(r.phone || r.name);
      const cleanedName = (r.name && cleanPhone10(r.name) !== r.name && /^\+?\d+$/.test(r.name)) ? cleanedPhone : (r.name || '');
      return {
        id: isNaN(Number(r.id)) ? r.id : Number(r.id),
        timestamp: r.call_timestamp ? new Date(r.call_timestamp).toISOString() : new Date().toISOString(),
        recordingFile: r.recording_file || undefined,
        name: cleanedName,
        phone: cleanedPhone,
        callType: r.call_type || '',
        type: r.call_type || '',
        duration: r.duration || '0:00',
        location: r.location || '',
        agent: r.agent || '',
        description: r.description || ''
      };
    });
  } catch (err) {
    console.error('[DB.getCalls Error]', err.message);
    const seen = new Set();
    const unique = [];
    for (const c of (fallbackMemory.calls || [])) {
      const idKey = String(c.id);
      if (!seen.has(idKey)) {
        seen.add(idKey);
        const cleanedPhone = cleanPhone10(c.phone || c.name);
        const cleanedName = (c.name && cleanPhone10(c.name) !== c.name && /^\+?\d+$/.test(c.name)) ? cleanedPhone : c.name;
        unique.push({
          ...c,
          phone: cleanedPhone || c.phone,
          name: cleanedName || c.name
        });
      }
    }
    fallbackMemory.calls = unique;
    return unique;
  }
}

export async function addCall(c) {
  const cleanPhone10 = (p) => {
    if (!p) return '';
    const d = String(p).replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : String(p);
  };

  const callId = c.id || Date.now();
  const rawPhone = c.phone || c.name || '';
  const cleanedPhone = cleanPhone10(rawPhone);
  const rawName = c.name || '';
  const cleanedName = (rawName && cleanPhone10(rawName) !== rawName && /^\+?\d+$/.test(rawName)) ? cleanedPhone : rawName;

  const callRecord = {
    id: isNaN(Number(callId)) ? callId : Number(callId),
    timestamp: c.timestamp || new Date().toISOString(),
    ...c,
    phone: cleanedPhone || c.phone,
    name: cleanedName || c.name,
    recordingFile: c.recordingFile || undefined
  };

  if (!fallbackMemory.calls) fallbackMemory.calls = [];
  const existingIdx = fallbackMemory.calls.findIndex(item => String(item.id) === String(callRecord.id));
  if (existingIdx !== -1) {
    fallbackMemory.calls[existingIdx] = { ...fallbackMemory.calls[existingIdx], ...callRecord };
  } else {
    fallbackMemory.calls.unshift(callRecord);
  }
  persistFallbackMemory();

  if (!isConnected) return callRecord;
  try {
    await pool.query(`
      INSERT INTO calls (id, call_timestamp, recording_file, name, phone, call_type, duration, location, agent, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE 
        recording_file = COALESCE(VALUES(recording_file), recording_file),
        duration = COALESCE(VALUES(duration), duration),
        description = COALESCE(VALUES(description), description),
        agent = COALESCE(VALUES(agent), agent),
        phone = COALESCE(VALUES(phone), phone)
    `, [
      String(callRecord.id),
      toDatetime(callRecord.timestamp) || new Date(),
      callRecord.recordingFile || null,
      callRecord.name || null,
      callRecord.phone || null,
      callRecord.callType || callRecord.type || null,
      callRecord.duration || null,
      callRecord.location || null,
      callRecord.agent || null,
      callRecord.description || null
    ]);
  } catch (err) {
    console.error('[DB.addCall Error]', err.message);
  }
  return callRecord;
}

export async function deleteCall(id) {
  fallbackMemory.calls = fallbackMemory.calls.filter(c => String(c.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM calls WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteCall Error]', err.message);
  }
}

export async function deleteDemoCalls() {
  fallbackMemory.calls = fallbackMemory.calls.filter(c => !String(c.description || '').includes('Simulated') && !String(c.location || '').includes('Simulated'));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM calls WHERE description LIKE "%Simulated%" OR location LIKE "%Simulated%"');
  } catch (err) {
    console.error('[DB.deleteDemoCalls Error]', err.message);
  }
}

// ---------------- TEAMS ----------------
export async function getTeams() {
  if (!isConnected) return fallbackMemory.teams || [];
  try {
    const [rows] = await pool.query('SELECT * FROM teams');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      unit: r.unit,
      commander: r.commander,
      nodes: r.nodes,
      assignedUsers: safeJson(r.assigned_users, []),
      status: r.status || 'Active'
    }));
  } catch (err) {
    console.error('[DB.getTeams Error]', err.message);
    return fallbackMemory.teams || [];
  }
}

export async function saveTeam(t) {
  if (!t || !t.id) return;
  const idx = fallbackMemory.teams.findIndex(item => item.id === t.id);
  if (idx !== -1) fallbackMemory.teams[idx] = { ...fallbackMemory.teams[idx], ...t };
  else fallbackMemory.teams.push(t);

  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO teams (id, name, unit, commander, nodes, assigned_users, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        unit = VALUES(unit),
        commander = VALUES(commander),
        nodes = VALUES(nodes),
        assigned_users = VALUES(assigned_users),
        status = VALUES(status)
    `, [
      String(t.id),
      t.name || null,
      t.unit || null,
      t.commander || 'UNASSIGNED',
      t.nodes || 0,
      JSON.stringify(t.assignedUsers || []),
      t.status || 'Active'
    ]);
  } catch (err) {
    console.error('[DB.saveTeam Error]', err.message);
  }
}

export async function deleteTeam(id) {
  fallbackMemory.teams = fallbackMemory.teams.filter(t => t.id !== id);
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM teams WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteTeam Error]', err.message);
  }
}

// ---------------- ROLES ----------------
export async function getRoles() {
  if (!isConnected) return fallbackMemory.roles || [];
  try {
    const [rows] = await pool.query('SELECT * FROM roles');
    if (rows.length === 0) return fallbackMemory.roles || [];
    return rows.map(r => ({
      id: r.id,
      title: r.title,
      desc: r.description,
      theme: r.theme,
      modules: safeJson(r.modules, [])
    }));
  } catch (err) {
    console.error('[DB.getRoles Error]', err.message);
    return fallbackMemory.roles || [];
  }
}

export async function saveRoles(rolesArray) {
  if (!Array.isArray(rolesArray)) return;
  fallbackMemory.roles = rolesArray;
  if (!isConnected) return;
  try {
    for (const r of rolesArray) {
      await pool.query(`
        INSERT INTO roles (id, title, description, theme, modules)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          description = VALUES(description),
          theme = VALUES(theme),
          modules = VALUES(modules)
      `, [r.id, r.title, r.desc || r.description, r.theme, JSON.stringify(r.modules || [])]);
    }
  } catch (err) {
    console.error('[DB.saveRoles Error]', err.message);
  }
}

// ---------------- CHATS ----------------
export async function getChats() {
  if (!isConnected) return fallbackMemory.chats || [];
  try {
    const [rows] = await pool.query('SELECT * FROM chats ORDER BY message_timestamp ASC');
    return rows.map(r => ({
      id: r.id,
      senderId: r.sender_id,
      senderName: r.sender_name,
      receiverId: r.receiver_id,
      receiverName: r.receiver_name,
      text: r.message_text,
      timestamp: r.message_timestamp ? new Date(r.message_timestamp).toISOString() : new Date().toISOString()
    }));
  } catch (err) {
    console.error('[DB.getChats Error]', err.message);
    return fallbackMemory.chats || [];
  }
}

export async function addChat(c) {
  const chatItem = {
    id: c.id || Date.now().toString(),
    senderId: c.senderId || null,
    senderName: c.senderName || null,
    receiverId: c.receiverId || null,
    receiverName: c.receiverName || null,
    text: c.text || c.messageText || '',
    timestamp: c.timestamp || new Date().toISOString()
  };
  fallbackMemory.chats.push(chatItem);

  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO chats (id, sender_id, sender_name, receiver_id, receiver_name, message_text, message_timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      String(chatItem.id),
      chatItem.senderId,
      chatItem.senderName,
      chatItem.receiverId,
      chatItem.receiverName,
      chatItem.text,
      toDatetime(chatItem.timestamp) || new Date()
    ]);
  } catch (err) {
    console.error('[DB.addChat Error]', err.message);
  }
}

export async function deleteChat(id) {
  fallbackMemory.chats = fallbackMemory.chats.filter(c => String(c.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM chats WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteChat Error]', err.message);
  }
}

export async function deleteConversation(u1, u2) {
  const p1 = String(u1).toLowerCase();
  const p2 = String(u2).toLowerCase();
  fallbackMemory.chats = fallbackMemory.chats.filter(c => {
    const s = String(c.senderId || c.senderName || '').toLowerCase();
    const r = String(c.receiverId || c.receiverName || '').toLowerCase();
    return !((s === p1 && r === p2) || (s === p2 && r === p1));
  });

  if (!isConnected) return;
  try {
    await pool.query(`
      DELETE FROM chats WHERE
        (LOWER(sender_id) = LOWER(?) AND LOWER(receiver_id) = LOWER(?)) OR
        (LOWER(sender_id) = LOWER(?) AND LOWER(receiver_id) = LOWER(?))
    `, [u1, u2, u2, u1]);
  } catch (err) {
    console.error('[DB.deleteConversation Error]', err.message);
  }
}

// ---------------- INBOX ----------------
export async function getInbox() {
  if (!isConnected) return fallbackMemory.inboxMessages || [];
  try {
    const [rows] = await pool.query('SELECT * FROM inbox_messages ORDER BY created_at DESC');
    return rows.map(r => ({
      id: r.id,
      to: r.to_addr || r.recipient,
      recipient: r.recipient || r.to_addr,
      cc: r.cc,
      subject: r.subject,
      body: r.body,
      attachments: safeJson(r.attachments, []),
      sender: r.sender,
      date: r.message_date,
      isRead: !!r.is_read,
      status: r.status,
      isStarred: !!r.is_starred,
      readBy: safeJson(r.read_by, [])
    }));
  } catch (err) {
    console.error('[DB.getInbox Error]', err.message);
    return fallbackMemory.inboxMessages || [];
  }
}

export async function saveInboxMessage(msg) {
  if (!msg || !msg.id) return;
  const idx = fallbackMemory.inboxMessages.findIndex(m => String(m.id) === String(msg.id));
  if (idx !== -1) fallbackMemory.inboxMessages[idx] = { ...fallbackMemory.inboxMessages[idx], ...msg };
  else fallbackMemory.inboxMessages.unshift(msg);

  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO inbox_messages (id, recipient, to_addr, cc, subject, body, attachments, sender, message_date, is_read, status, is_starred, read_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        recipient = VALUES(recipient),
        to_addr = VALUES(to_addr),
        cc = VALUES(cc),
        subject = VALUES(subject),
        body = VALUES(body),
        attachments = VALUES(attachments),
        sender = VALUES(sender),
        message_date = VALUES(message_date),
        is_read = VALUES(is_read),
        status = VALUES(status),
        is_starred = VALUES(is_starred),
        read_by = VALUES(read_by)
    `, [
      String(msg.id),
      msg.recipient || msg.to || null,
      msg.to || msg.recipient || null,
      msg.cc || null,
      msg.subject || null,
      msg.body || null,
      JSON.stringify(msg.attachments || []),
      msg.sender || null,
      msg.date || null,
      msg.isRead ? 1 : 0,
      msg.status || null,
      msg.isStarred ? 1 : 0,
      JSON.stringify(msg.readBy || [])
    ]);
  } catch (err) {
    console.error('[DB.saveInboxMessage Error]', err.message);
  }
}

export async function deleteInboxMessage(id) {
  fallbackMemory.inboxMessages = fallbackMemory.inboxMessages.filter(m => String(m.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM inbox_messages WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteInboxMessage Error]', err.message);
  }
}

// ---------------- POLICIES ----------------
export async function getPolicies() {
  if (!isConnected) return fallbackMemory.policies || [];
  try {
    const [rows] = await pool.query('SELECT * FROM policies ORDER BY created_at DESC');
    return rows.map(r => ({ id: r.id, title: r.title, content: r.content }));
  } catch (err) {
    console.error('[DB.getPolicies Error]', err.message);
    return fallbackMemory.policies || [];
  }
}

export async function savePolicy(p) {
  if (!p || !p.id) return;
  fallbackMemory.policies.push(p);
  if (!isConnected) return;
  try {
    await pool.query('INSERT INTO policies (id, title, content) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE title=VALUES(title), content=VALUES(content)',
      [String(p.id), p.title || '', p.content || '']);
  } catch (err) {
    console.error('[DB.savePolicy Error]', err.message);
  }
}

export async function deletePolicy(id) {
  fallbackMemory.policies = fallbackMemory.policies.filter(p => String(p.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM policies WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deletePolicy Error]', err.message);
  }
}

// ---------------- LOGS ----------------
export async function getLogs() {
  if (!isConnected) return fallbackMemory.systemLogs || [];
  try {
    const [rows] = await pool.query('SELECT * FROM system_logs ORDER BY log_timestamp DESC LIMIT 1000');
    return rows.map(r => ({
      id: r.id,
      timestamp: r.log_timestamp ? new Date(r.log_timestamp).toISOString() : new Date().toISOString(),
      actionType: r.action_type || r.action,
      action: r.action || r.action_type,
      user: r.user,
      details: r.details,
      ip_address: r.ip_address
    }));
  } catch (err) {
    console.error('[DB.getLogs Error]', err.message);
    return fallbackMemory.systemLogs || [];
  }
}

export async function addLog(log) {
  const newLog = {
    id: log.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
    timestamp: log.timestamp || new Date().toISOString(),
    actionType: log.actionType || log.action || 'ACTIVITY',
    action: log.action || log.actionType || 'ACTIVITY',
    user: log.user || 'System',
    details: log.details || '',
    ip_address: log.ip_address || '127.0.0.1'
  };
  fallbackMemory.systemLogs.unshift(newLog);
  if (fallbackMemory.systemLogs.length > 2000) fallbackMemory.systemLogs.length = 2000;

  if (!isConnected) return newLog;
  try {
    await pool.query(`
      INSERT INTO system_logs (id, log_timestamp, action_type, action, user, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      String(newLog.id),
      toDatetime(newLog.timestamp) || new Date(),
      newLog.actionType,
      newLog.action,
      newLog.user,
      newLog.details,
      newLog.ip_address
    ]);
  } catch (err) {
    console.error('[DB.addLog Error]', err.message);
  }
  return newLog;
}

export async function clearLogs() {
  fallbackMemory.systemLogs = [];
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM system_logs');
  } catch (err) {
    console.error('[DB.clearLogs Error]', err.message);
  }
}

// ---------------- SETTINGS & POOL LIMITS ----------------
export async function getCrmSettings() {
  if (!isConnected) return fallbackMemory.crmSettings;
  try {
    const [rows] = await pool.query('SELECT * FROM crm_settings LIMIT 1');
    if (rows.length > 0) {
      const row = rows[0];
      let parsed = {};
      if (row.settings_json) {
        parsed = safeJson(row.settings_json, {});
      }
      const merged = {
        companyName: row.company_name || parsed.companyName || 'DEMO',
        logoText: row.logo_text || parsed.logoText || 'A',
        subtitle: row.subtitle || parsed.subtitle || 'COMMAND CENTER',
        userSubtitle: row.user_subtitle || parsed.userSubtitle || 'NETWORK ASSOCIATE',
        logoImage: row.logo_image || parsed.logoImage || '/hero.png?v=2',
        securityCode: row.security_code || parsed.securityCode || '0926',
        ...parsed
      };
      fallbackMemory.crmSettings = merged;
      return merged;
    }
    return fallbackMemory.crmSettings;
  } catch (err) {
    console.error('[DB.getCrmSettings Error]', err.message);
    return fallbackMemory.crmSettings;
  }
}

export async function saveCrmSettings(settings) {
  fallbackMemory.crmSettings = settings;
  if (!isConnected) return;
  try {
    const jsonStr = JSON.stringify(settings);
    const companyName = settings.companyName || 'DEMO';
    const logoText = settings.logoText || 'A';
    const subtitle = settings.subtitle || 'COMMAND CENTER';
    const userSubtitle = settings.userSubtitle || 'NETWORK ASSOCIATE';
    const logoImage = settings.logoImage || '/hero.png?v=2';
    const securityCode = settings.securityCode || '0926';

    await pool.query(`
      INSERT INTO crm_settings (id, company_name, logo_text, subtitle, user_subtitle, logo_image, security_code, settings_json)
      VALUES ("default", ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE 
        company_name = VALUES(company_name),
        logo_text = VALUES(logo_text),
        subtitle = VALUES(subtitle),
        user_subtitle = VALUES(user_subtitle),
        logo_image = VALUES(logo_image),
        security_code = VALUES(security_code),
        settings_json = VALUES(settings_json)
    `, [companyName, logoText, subtitle, userSubtitle, logoImage, securityCode, jsonStr]);
  } catch (err) {
    // Graceful fallback if table has only settings_json
    try {
      await pool.query('INSERT INTO crm_settings (id, settings_json) VALUES ("default", ?) ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)',
        [JSON.stringify(settings)]);
    } catch (e2) {
      console.error('[DB.saveCrmSettings Error]', err.message);
    }
  }
}

export async function getMonthlySecurityState() {
  const localState = fallbackMemory.monthlySecurityState || { unlockedMonth: null, unlockedBy: null, unlockedAt: null };
  if (!isConnected) return localState;
  try {
    const [rows] = await pool.query('SELECT unlocked_month, unlocked_by, unlocked_at FROM monthly_security_state WHERE id = "default" LIMIT 1');
    if (rows.length > 0) {
      const state = {
        unlockedMonth: rows[0].unlocked_month || null,
        unlockedBy: rows[0].unlocked_by || null,
        unlockedAt: rows[0].unlocked_at || null
      };
      fallbackMemory.monthlySecurityState = state;
      return state;
    }
    return localState;
  } catch (err) {
    console.error('[DB.getMonthlySecurityState Error]', err.message);
    return localState;
  }
}

export async function saveMonthlySecurityState({ unlockedMonth, unlockedBy = 'CRM User', unlockedAt = new Date() }) {
  const state = {
    unlockedMonth: unlockedMonth || null,
    unlockedBy: unlockedBy || 'CRM User',
    unlockedAt: unlockedAt instanceof Date ? unlockedAt.toISOString() : unlockedAt
  };
  fallbackMemory.monthlySecurityState = state;
  persistFallbackMemory();
  if (!isConnected) return state;
  try {
    await pool.query(`
      INSERT INTO monthly_security_state (id, unlocked_month, unlocked_by, unlocked_at)
      VALUES ("default", ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        unlocked_month = VALUES(unlocked_month),
        unlocked_by = VALUES(unlocked_by),
        unlocked_at = VALUES(unlocked_at)
    `, [state.unlockedMonth, state.unlockedBy, toDatetime(state.unlockedAt) || new Date()]);
  } catch (err) {
    console.error('[DB.saveMonthlySecurityState Error]', err.message);
  }
  return state;
}

export async function getPoolLimits() {
  if (!isConnected) return fallbackMemory.poolLimits;
  try {
    const [rows] = await pool.query('SELECT * FROM pool_limits');
    if (rows.length > 0) {
      const res = {};
      rows.forEach(r => {
        res[r.pool_name] = {
          batch_size: r.batch_size,
          max_total: r.max_total,
          max_unread: r.max_unread
        };
      });
      fallbackMemory.poolLimits = res;
      return res;
    }
    return fallbackMemory.poolLimits;
  } catch (err) {
    console.error('[DB.getPoolLimits Error]', err.message);
    return fallbackMemory.poolLimits;
  }
}

export async function savePoolLimit(poolName, limit) {
  if (!fallbackMemory.poolLimits) fallbackMemory.poolLimits = {};
  fallbackMemory.poolLimits[poolName] = limit;
  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO pool_limits (pool_name, batch_size, max_total, max_unread)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        batch_size = VALUES(batch_size),
        max_total = VALUES(max_total),
        max_unread = VALUES(max_unread)
    `, [poolName, limit.batch_size || 10, limit.max_total || 600, limit.max_unread || 10]);
  } catch (err) {
    console.error('[DB.savePoolLimit Error]', err.message);
  }
}

export async function deletePoolLimit(poolName) {
  if (fallbackMemory.poolLimits) delete fallbackMemory.poolLimits[poolName];
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM pool_limits WHERE pool_name = ?', [poolName]);
  } catch (err) {
    console.error('[DB.deletePoolLimit Error]', err.message);
  }
}

// ---------------- PIPELINE & AUTOMATION ----------------
export async function getPipeline() {
  if (!isConnected) return fallbackMemory.pipeline;
  try {
    const [rows] = await pool.query('SELECT stages FROM pipeline_custom WHERE id = "default"');
    if (rows.length > 0) {
      const parsed = safeJson(rows[0].stages, fallbackMemory.pipeline);
      fallbackMemory.pipeline = parsed;
      return parsed;
    }
    return fallbackMemory.pipeline;
  } catch (err) {
    console.error('[DB.getPipeline Error]', err.message);
    return fallbackMemory.pipeline;
  }
}

export async function savePipeline(stages) {
  fallbackMemory.pipeline = stages;
  if (!isConnected) return;
  try {
    await pool.query('INSERT INTO pipeline_custom (id, stages) VALUES ("default", ?) ON DUPLICATE KEY UPDATE stages = VALUES(stages)',
      [JSON.stringify(stages)]);
  } catch (err) {
    console.error('[DB.savePipeline Error]', err.message);
  }
}

export async function getAutomationRules() {
  if (!isConnected) return fallbackMemory.automationRules;
  try {
    const [rows] = await pool.query('SELECT * FROM automation_rules ORDER BY created_at DESC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      trigger: r.trigger_event,
      triggerValue: r.trigger_value,
      action: r.action,
      actionValue: r.action_value,
      active: !!r.active,
      conditions: safeJson(r.conditions, {})
    }));
  } catch (err) {
    console.error('[DB.getAutomationRules Error]', err.message);
    return fallbackMemory.automationRules;
  }
}

export async function saveAutomationRule(rule) {
  fallbackMemory.automationRules.push(rule);
  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO automation_rules (id, name, trigger_event, trigger_value, action, action_value, active, conditions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        trigger_event = VALUES(trigger_event),
        trigger_value = VALUES(trigger_value),
        action = VALUES(action),
        action_value = VALUES(action_value),
        active = VALUES(active),
        conditions = VALUES(conditions)
    `, [
      String(rule.id),
      rule.name || '',
      rule.trigger || '',
      rule.triggerValue || '',
      rule.action || '',
      rule.actionValue || '',
      rule.active !== false ? 1 : 0,
      JSON.stringify(rule.conditions || {})
    ]);
  } catch (err) {
    console.error('[DB.saveAutomationRule Error]', err.message);
  }
}

export async function deleteAutomationRule(id) {
  fallbackMemory.automationRules = fallbackMemory.automationRules.filter(r => String(r.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM automation_rules WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteAutomationRule Error]', err.message);
  }
}

// ---------------- INTEGRATIONS ----------------
export async function getIntegrations() {
  if (!isConnected) return fallbackMemory.integrations;
  try {
    const [rows] = await pool.query('SELECT * FROM integrations');
    const out = {};
    rows.forEach(r => {
      out[r.provider] = safeJson(r.config, {});
    });
    fallbackMemory.integrations = out;
    return out;
  } catch (err) {
    console.error('[DB.getIntegrations Error]', err.message);
    return fallbackMemory.integrations;
  }
}

export async function saveIntegrations(integrationsObj) {
  fallbackMemory.integrations = { ...fallbackMemory.integrations, ...integrationsObj };
  if (!isConnected) return;
  try {
    for (const [provider, config] of Object.entries(integrationsObj)) {
      await pool.query(`
        INSERT INTO integrations (provider, config) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE config = VALUES(config)
      `, [provider, JSON.stringify(config)]);
    }
  } catch (err) {
    console.error('[DB.saveIntegrations Error]', err.message);
  }
}

// ---------------- PAYMENTS ----------------
export async function getPayments() {
  if (!isConnected) return fallbackMemory.payments;
  try {
    const [rows] = await pool.query('SELECT * FROM payments ORDER BY created_at DESC');
    return rows.map(r => ({
      id: r.id,
      event: r.event,
      amount: Number(r.amount),
      currency: r.currency,
      status: r.status,
      customerName: r.customer_name,
      customerEmail: r.customer_email,
      customerPhone: r.customer_phone,
      description: r.description,
      method: r.method,
      manual: !!r.manual,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));
  } catch (err) {
    console.error('[DB.getPayments Error]', err.message);
    return fallbackMemory.payments;
  }
}

export async function addPayment(p) {
  fallbackMemory.payments.unshift(p);
  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO payments (id, event, amount, currency, status, customer_name, customer_email, customer_phone, description, method, manual, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      String(p.id),
      p.event || 'payment.manual',
      p.amount || 0,
      p.currency || 'INR',
      p.status || 'captured',
      p.customerName || '',
      p.customerEmail || '',
      p.customerPhone || '',
      p.description || '',
      p.method || '',
      p.manual ? 1 : 0,
      toDatetime(p.createdAt) || new Date()
    ]);
  } catch (err) {
    console.error('[DB.addPayment Error]', err.message);
  }
}

// ---------------- WHATSAPP MESSAGES ----------------
export async function getWhatsAppMessages() {
  if (!isConnected) return fallbackMemory.whatsappMessages;
  try {
    const [rows] = await pool.query('SELECT * FROM whatsapp_messages ORDER BY message_timestamp DESC');
    return rows.map(r => ({
      id: r.id,
      from: r.from_number,
      to: r.to_number,
      profileName: r.profile_name,
      text: r.message_text,
      type: r.message_type,
      direction: r.direction,
      status: r.status,
      read: !!r.is_read,
      agentName: r.agent_name,
      timestamp: r.message_timestamp ? new Date(r.message_timestamp).toISOString() : new Date().toISOString()
    }));
  } catch (err) {
    console.error('[DB.getWhatsAppMessages Error]', err.message);
    return fallbackMemory.whatsappMessages;
  }
}

export async function addWhatsAppMessage(msg) {
  fallbackMemory.whatsappMessages.unshift(msg);
  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO whatsapp_messages (id, from_number, to_number, profile_name, message_text, message_type, direction, status, is_read, agent_name, message_timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE status = VALUES(status), is_read = VALUES(is_read)
    `, [
      String(msg.id),
      msg.from || null,
      msg.to || null,
      msg.profileName || null,
      msg.text || null,
      msg.type || 'text',
      msg.direction || 'inbound',
      msg.status || 'received',
      msg.read ? 1 : 0,
      msg.agentName || null,
      toDatetime(msg.timestamp) || new Date()
    ]);
  } catch (err) {
    console.error('[DB.addWhatsAppMessage Error]', err.message);
  }
}

export async function markWhatsAppRead(from) {
  fallbackMemory.whatsappMessages = fallbackMemory.whatsappMessages.map(m => m.from === from ? { ...m, read: true } : m);
  if (!isConnected) return;
  try {
    await pool.query('UPDATE whatsapp_messages SET is_read = 1 WHERE from_number = ?', [from]);
  } catch (err) {
    console.error('[DB.markWhatsAppRead Error]', err.message);
  }
}

// ---------------- GMAIL LEADS ----------------
export async function getGmailLeads() {
  if (!isConnected) return fallbackMemory.gmailLeads;
  try {
    const [rows] = await pool.query('SELECT * FROM gmail_leads ORDER BY received_at DESC');
    return rows.map(r => ({
      id: r.id,
      from: r.from_email,
      name: r.name,
      subject: r.subject,
      body: r.body,
      receivedAt: r.received_at ? new Date(r.received_at).toISOString() : new Date().toISOString(),
      status: r.status,
      convertedToContact: !!r.converted_to_contact
    }));
  } catch (err) {
    console.error('[DB.getGmailLeads Error]', err.message);
    return fallbackMemory.gmailLeads;
  }
}

export async function addGmailLead(l) {
  fallbackMemory.gmailLeads.unshift(l);
  if (!isConnected) return;
  try {
    await pool.query(`
      INSERT INTO gmail_leads (id, from_email, name, subject, body, received_at, status, converted_to_contact)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      String(l.id),
      l.from || '',
      l.name || '',
      l.subject || '',
      l.body || '',
      toDatetime(l.receivedAt) || new Date(),
      l.status || 'unread',
      l.convertedToContact ? 1 : 0
    ]);
  } catch (err) {
    console.error('[DB.addGmailLead Error]', err.message);
  }
}

export async function markGmailLeadConverted(id) {
  const item = fallbackMemory.gmailLeads.find(l => String(l.id) === String(id));
  if (item) item.convertedToContact = true;
  if (!isConnected) return;
  try {
    await pool.query('UPDATE gmail_leads SET converted_to_contact = 1 WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.markGmailLeadConverted Error]', err.message);
  }
}

// ---------------- HRM CANDIDATES ----------------
export async function getHrmCandidates() {
  if (!isConnected) return fallbackMemory.hrmCandidates;
  try {
    const [rows] = await pool.query('SELECT candidate_data FROM hrm_candidates ORDER BY created_at DESC');
    return rows.map(r => safeJson(r.candidate_data, {}));
  } catch (err) {
    console.error('[DB.getHrmCandidates Error]', err.message);
    return fallbackMemory.hrmCandidates;
  }
}

export async function saveHrmCandidate(c) {
  if (!c || !c.id) return;
  fallbackMemory.hrmCandidates.push(c);
  if (!isConnected) return;
  try {
    await pool.query('INSERT INTO hrm_candidates (id, candidate_data) VALUES (?, ?) ON DUPLICATE KEY UPDATE candidate_data = VALUES(candidate_data)',
      [String(c.id), JSON.stringify(c)]);
  } catch (err) {
    console.error('[DB.saveHrmCandidate Error]', err.message);
  }
}

export async function deleteHrmCandidate(id) {
  fallbackMemory.hrmCandidates = fallbackMemory.hrmCandidates.filter(c => String(c.id) !== String(id));
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM hrm_candidates WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteHrmCandidate Error]', err.message);
  }
}

export async function getBlacklist() {
  if (!isConnected) return fallbackMemory.blacklist || [];
  try {
    const [rows] = await pool.query('SELECT * FROM blacklist ORDER BY created_at DESC');
    return rows.map(r => {
      if (r.blacklist_data) {
        try {
          const parsed = JSON.parse(r.blacklist_data);
          return { ...parsed, id: r.id, number: r.number, name: r.name, reason: r.reason, date: r.date, isUnlocked: !!r.is_unlocked };
        } catch(e) {}
      }
      return {
        id: r.id,
        number: r.number,
        name: r.name,
        reason: r.reason,
        date: r.date,
        isUnlocked: !!r.is_unlocked
      };
    });
  } catch (err) {
    console.error('[DB.getBlacklist Error]', err.message);
    return fallbackMemory.blacklist || [];
  }
}

export async function saveBlacklistItem(item) {
  if (!item || !item.id) return false;
  const idx = (fallbackMemory.blacklist || []).findIndex(b => String(b.id) === String(item.id));
  if (idx >= 0) fallbackMemory.blacklist[idx] = item;
  else fallbackMemory.blacklist.unshift(item);

  if (!isConnected) return true;
  try {
    await pool.query(
      `INSERT INTO blacklist (id, number, name, reason, date, is_unlocked, blacklist_data)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         number = VALUES(number),
         name = VALUES(name),
         reason = VALUES(reason),
         date = VALUES(date),
         is_unlocked = VALUES(is_unlocked),
         blacklist_data = VALUES(blacklist_data)`,
      [
        String(item.id),
        item.number || '',
        item.name || null,
        item.reason || '',
        item.date || '',
        item.isUnlocked ? 1 : 0,
        JSON.stringify(item)
      ]
    );
    return true;
  } catch (err) {
    console.error('[DB.saveBlacklistItem Error]', err.message);
    return false;
  }
}

export async function deleteBlacklistItem(id) {
  fallbackMemory.blacklist = (fallbackMemory.blacklist || []).filter(b => String(b.id) !== String(id));
  if (!isConnected) return true;
  try {
    await pool.query('DELETE FROM blacklist WHERE id = ?', [String(id)]);
    return true;
  } catch (err) {
    console.error('[DB.deleteBlacklistItem Error]', err.message);
    return false;
  }
}

// ---------------- SIP TRUNKS ----------------
export async function getSipTrunks() {
  if (!isConnected) return fallbackMemory.sipTrunks || [];
  try {
    const [rows] = await pool.query('SELECT * FROM sip_trunks ORDER BY created_at DESC');
    return rows.map(r => ({
      id: r.id,
      server: r.server,
      carrier: r.carrier,
      trunkName: r.trunk_name,
      trunkIp: r.trunk_ip,
      userName: r.user_name,
      password: r.password,
      createdAt: r.created_at
    }));
  } catch (err) {
    console.error('[DB.getSipTrunks Error]', err.message);
    return fallbackMemory.sipTrunks || [];
  }
}

export async function saveSipTrunk(trunk) {
  if (!trunk) return [];
  const list = Array.isArray(trunk) ? trunk : [trunk];
  fallbackMemory.sipTrunks = list;
  if (!isConnected) return list;
  try {
    for (const t of list) {
      if (!t.id) continue;
      await pool.query(
        'INSERT INTO sip_trunks (id, server, carrier, trunk_name, trunk_ip, user_name, password) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE server=VALUES(server), carrier=VALUES(carrier), trunk_name=VALUES(trunk_name), trunk_ip=VALUES(trunk_ip), user_name=VALUES(user_name), password=VALUES(password)',
        [String(t.id), t.server || '', t.carrier || '', t.trunkName || '', t.trunkIp || '', t.userName || '', t.password || '']
      );
    }
  } catch (err) {
    console.error('[DB.saveSipTrunk Error]', err.message);
  }
  return list;
}

export async function deleteSipTrunk(id) {
  if (!id) return;
  if (fallbackMemory.sipTrunks) {
    fallbackMemory.sipTrunks = fallbackMemory.sipTrunks.filter(t => String(t.id) !== String(id));
  }
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM sip_trunks WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteSipTrunk Error]', err.message);
  }
}

// ---------------- CALLING EXTENSIONS ----------------
export async function getCallingExtensions() {
  if (!isConnected) return fallbackMemory.callingExtensions || [];
  try {
    const [rows] = await pool.query('SELECT * FROM calling_extensions ORDER BY created_at DESC');
    return rows.map(r => ({
      id: r.id,
      server: r.server,
      trunkName: r.trunk_name,
      didNumber: r.did_number,
      extension: r.extension,
      password: r.password,
      recording: Boolean(r.recording),
      createdAt: r.created_at
    }));
  } catch (err) {
    return fallbackMemory.callingExtensions || [];
  }
}

export async function saveCallingExtension(ext) {
  if (!ext) return [];
  const list = Array.isArray(ext) ? ext : [ext];
  fallbackMemory.callingExtensions = list;
  if (!isConnected) return list;
  try {
    for (const e of list) {
      if (!e.id) continue;
      await pool.query(
        'INSERT INTO calling_extensions (id, server, trunk_name, did_number, extension, password, recording) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE server=VALUES(server), trunk_name=VALUES(trunk_name), did_number=VALUES(did_number), extension=VALUES(extension), password=VALUES(password), recording=VALUES(recording)',
        [String(e.id), e.server || '', e.trunkName || '', e.didNumber || '', e.extension || '', e.password || '', e.recording ? 1 : 0]
      );
    }
  } catch (err) {
    console.error('[DB.saveCallingExtension Error]', err.message);
  }
  return list;
}

export async function deleteCallingExtension(id) {
  if (!id) return;
  if (fallbackMemory.callingExtensions) {
    fallbackMemory.callingExtensions = fallbackMemory.callingExtensions.filter(e => String(e.id) !== String(id));
  }
  if (!isConnected) return;
  try {
    await pool.query('DELETE FROM calling_extensions WHERE id = ?', [String(id)]);
  } catch (err) {
    console.error('[DB.deleteCallingExtension Error]', err.message);
  }
}

export async function getDbStatus() {
  const status = {
    connected: isConnected,
    host: DB_CONFIG.host,
    port: DB_CONFIG.port,
    database: DB_CONFIG.database,
    user: DB_CONFIG.user,
    driver: 'mysql2/promise',
    tables: []
  };
  if (isConnected && pool) {
    try {
      const [rows] = await pool.query('SHOW TABLES');
      status.tables = rows.map(r => Object.values(r)[0]);
      const [[{ uCount }]] = await pool.query('SELECT COUNT(*) AS uCount FROM users');
      const [[{ cCount }]] = await pool.query('SELECT COUNT(*) AS cCount FROM contacts');
      const [[{ callCount }]] = await pool.query('SELECT COUNT(*) AS callCount FROM calls');
      status.counts = { users: uCount, contacts: cCount, calls: callCount };
    } catch (e) {
      status.error = e.message;
    }
  } else {
    status.fallback = {
      users: fallbackMemory.users.length,
      contacts: fallbackMemory.contacts.length,
      calls: fallbackMemory.calls.length
    };
  }
  return status;
}

export default {
  initDB,
  isDbConnected,
  getDbStatus,
  getContacts,
  saveContacts,
  saveContact,
  deleteContact,
  deleteContactsByPool,
  deleteContactsByBatch,
  getUsers,
  saveUser,
  deleteUser,
  getCalls,
  addCall,
  deleteCall,
  deleteDemoCalls,
  getTeams,
  saveTeam,
  deleteTeam,
  getRoles,
  saveRoles,
  getChats,
  addChat,
  deleteChat,
  deleteConversation,
  getInbox,
  saveInboxMessage,
  deleteInboxMessage,
  getPolicies,
  savePolicy,
  deletePolicy,
  getLogs,
  addLog,
  clearLogs,
  getCrmSettings,
  saveCrmSettings,
  getMonthlySecurityState,
  saveMonthlySecurityState,
  getPoolLimits,
  savePoolLimit,
  deletePoolLimit,
  getPipeline,
  savePipeline,
  getAutomationRules,
  saveAutomationRule,
  deleteAutomationRule,
  getIntegrations,
  saveIntegrations,
  getPayments,
  addPayment,
  getWhatsAppMessages,
  addWhatsAppMessage,
  markWhatsAppRead,
  getGmailLeads,
  addGmailLead,
  markGmailLeadConverted,
  getHrmCandidates,
  saveHrmCandidate,
  deleteHrmCandidate,
  getBlacklist,
  saveBlacklistItem,
  deleteBlacklistItem,
  getSipTrunks,
  saveSipTrunk,
  deleteSipTrunk,
  getCallingExtensions,
  saveCallingExtension,
  deleteCallingExtension
};
