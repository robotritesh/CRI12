import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import db, { initDB, toDatetime, toDate } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const ASTERISK_RECORDINGS_DIR = '/var/spool/asterisk/monitor';
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Recordings directory
const recDir = path.join(__dirname, 'recordings');
if (!fs.existsSync(recDir)) fs.mkdirSync(recDir, { recursive: true });

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/api/recordings', express.static(path.join(__dirname, 'recordings')));
app.use('/api/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_\-\.]/g, '_');
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

app.post('/api/upload', upload.any(), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files were uploaded' });
    }
    const files = req.files.map(f => ({
      name: f.originalname,
      filename: f.filename,
      size: f.size,
      mimetype: f.mimetype,
      url: `/api/uploads/${f.filename}`
    }));
    res.json({ success: true, files, file: files[0] });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/uploads/download/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(filePath)) {
    const originalName = req.query.name || filename;
    res.download(filePath, originalName);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

// Database Health & Status Endpoint
app.get('/api/db-status', async (req, res) => {
  try {
    const status = await db.getDbStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =================== INTEGRATION CONFIGS ===================
const WA_VERIFY_TOKEN = 'demo_crm_whatsapp_2024';
const WA_ACCESS_TOKEN = process.env.WA_ACCESS_TOKEN || 'YOUR_WHATSAPP_ACCESS_TOKEN';
const WA_PHONE_NUMBER_ID = process.env.WA_PHONE_NUMBER_ID || 'YOUR_PHONE_NUMBER_ID';
const META_VERIFY_TOKEN = 'demo_crm_meta_2024';
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'YOUR_RAZORPAY_SECRET';

export const INITIAL_ROLES = [
  { id: 'admin', title: 'Admin', desc: 'Total system override', theme: 'admin', modules: ['LEADS','CLIENTS','CONTACTS','VOICE BOX','ADMIN CONTROL','SETTINGS','FOLLOW UPS','DETAILS','FREE TRIALS','SALES ORDERS','APPROVE SALES ORDERS','MIS','MAILBOX','SMS BOX','POLICIES','REPORTS','MISSED CALLS','MONITORING','BLACKLIST','LOGS','STATUS','ACCOUNT CREATE','ACCOUNT DETAILS','STATUS PROTOCOLS','MEMBER ACCESS','CREATE TEAM','ADMIN: USERS','ADMIN: TEAMS','ADMIN: ROLES','ADMIN: TERMINAL','ADMIN: SYSTEM','ADMIN: COMMS','ADMIN: LEADS','ADMIN: LOGS','HRM','ACTIVE TIME','SYSTEM BROADCASTS','INTEGRATIONS','PIPELINE','AUTOMATION','SALES INTELLIGENCE','SIP TRUNK','CALLING EXTENSION','CUSTOM CRM'] },
  { id: 'ba', title: 'Business Associate', desc: 'Sales and client interaction', theme: 'ba', modules: ['LEADS','CONTACTS','FOLLOW UPS','FREE TRIALS','SALES ORDERS','VOICE BOX','MISSED CALLS','MAILBOX','STATUS','BLACKLIST','LOGS','POLICIES','DETAILS','ACTIVE TIME','PIPELINE'] },
  { id: 'tl', title: 'Team Leader', desc: 'Supervision and oversight', theme: 'tl', modules: ['LEADS','CLIENTS','CONTACTS','VOICE BOX','FOLLOW UPS','FREE TRIALS','MAILBOX','STATUS','MISSED CALLS','LOGS','ACTIVE TIME','MONITORING','PIPELINE'] },
  { id: 'mgr', title: 'Manager', desc: 'Departmental management and strategy', theme: 'mgr', modules: ['LEADS','CLIENTS','CONTACTS','VOICE BOX','FOLLOW UPS','FREE TRIALS','SALES ORDERS','APPROVE SALES ORDERS','MIS','MAILBOX','REPORTS','MISSED CALLS','MONITORING','LOGS','STATUS','BLACKLIST','POLICIES','DETAILS','ACTIVE TIME','PIPELINE','AUTOMATION','INTEGRATIONS'] },
  { id: 'hr', title: 'HR', desc: 'Human resources and recruitment', theme: 'hr', modules: ['MAILBOX','LOGS','HRM','ACCOUNT CREATE','ACCOUNT DETAILS','STATUS PROTOCOLS','MEMBER ACCESS','CREATE TEAM','ADMIN: USERS','ADMIN: TEAMS','ADMIN: SYSTEM','ADMIN: ROLES','ADMIN: TERMINAL','ACTIVE TIME'] }
];

export const DEFAULT_POOL_LIMITS = {
  'FRESH': { batch_size: 10, max_total: 600, max_unread: 10 },
  'POTENTIAL': { batch_size: 10, max_total: 600, max_unread: 10 },
  'PRIME': { batch_size: 10, max_total: 600, max_unread: 10 },
  'NINJA': { batch_size: 10, max_total: 600, max_unread: 10 },
  'DIGITAL': { batch_size: 10, max_total: 600, max_unread: 10 }
};

let onlineUsers = {};

// Helper: parse active time string like "2h 30m" to seconds
const parseActiveTime = (str) => {
  if (!str) return 0;
  const m = str.match(/(\d+)h\s*(\d+)m/i);
  return m ? parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 : 0;
};

// Auto-run automation rules on new lead
const runAutomation = async (contact) => {
  try {
    const rules = await db.getAutomationRules();
    rules.forEach(rule => {
      if (!rule.active) return;
      let match = false;
      if (rule.trigger === 'new_lead') match = true;
      if (rule.trigger === 'source' && contact.source === rule.triggerValue) match = true;
      if (rule.trigger === 'pool' && contact.pool === rule.triggerValue) match = true;
      if (match) {
        if (rule.action === 'assign_pool') contact.pool = rule.actionValue;
        if (rule.action === 'set_status') contact.status = rule.actionValue;
        if (rule.action === 'assign_user') contact.assignedTo = rule.actionValue;
      }
    });
  } catch (e) {
    console.error('Automation error:', e.message);
  }
  return contact;
};

// =================== RECORDINGS ===================
app.get('/api/recordings/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[A-Za-z0-9._-]+$/.test(filename)) return res.status(400).json({ error: 'Invalid filename' });
  const localFile = path.join(__dirname, 'recordings', filename);
  if (fs.existsSync(localFile)) return res.sendFile(localFile);
  const asteriskFile = path.join(ASTERISK_RECORDINGS_DIR, filename);
  if (!fs.existsSync(asteriskFile)) return res.status(404).json({ error: 'Recording not found' });
  try {
    const stat = fs.statSync(asteriskFile);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    return res.sendFile(asteriskFile, { dotfiles: 'deny' }, (err) => { if (err && !res.headersSent) res.status(500).json({ error: 'Failed to send' }); });
  } catch(err) { return res.status(500).json({ error: 'Failed to access' }); }
});

// =================== CRM SETTINGS & MONTHLY SECURITY ===================
const MONTHLY_SECURITY_CODE = process.env.MONTHLY_SECURITY_CODE || '2025';

function getCurrentMonthlyLockCycle(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = now.getDate();
  const currentMonth = `${year}-${month}`;
  return { currentMonth, day, isDue: day >= 7 };
}

app.get('/api/monthly-security/status', async (req, res) => {
  try {
    const state = await db.getMonthlySecurityState();
    const { currentMonth, day, isDue } = getCurrentMonthlyLockCycle();
    const locked = isDue && state?.unlockedMonth !== currentMonth;
    res.json({
      locked,
      currentMonth,
      day,
      unlockedMonth: state?.unlockedMonth || null,
      unlockedBy: state?.unlockedBy || null,
      unlockedAt: state?.unlockedAt || null
    });
  } catch (err) {
    res.status(500).json({ locked: true, error: 'Failed to check monthly security status' });
  }
});

app.post('/api/monthly-security/verify', async (req, res) => {
  try {
    const { code, username } = req.body || {};
    if (String(code || '').trim() !== String(MONTHLY_SECURITY_CODE).trim()) {
      return res.status(401).json({ success: false, error: 'Invalid security code. Access denied.' });
    }
    const { currentMonth } = getCurrentMonthlyLockCycle();
    const actor = String(username || '').trim() || 'CRM User';
    const state = await db.saveMonthlySecurityState({
      unlockedMonth: currentMonth,
      unlockedBy: actor,
      unlockedAt: new Date()
    });
    try {
      await db.addLog({
        type: 'SECURITY',
        user: actor,
        details: `Monthly CRM security verification completed for ${currentMonth}`
      });
    } catch (e) {}
    res.json({
      success: true,
      locked: false,
      currentMonth,
      unlockedMonth: state.unlockedMonth,
      unlockedBy: state.unlockedBy,
      unlockedAt: state.unlockedAt
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to verify monthly security code' });
  }
});

app.get('/api/crm-settings', async (req, res) => {
  const settings = await db.getCrmSettings();
  const safeSettings = settings ? { ...settings } : { companyName: 'DEMO', logoText: 'A', subtitle: 'COMMAND CENTER', userSubtitle: 'NETWORK ASSOCIATE' };
  delete safeSettings.securityCode;
  res.json(safeSettings);
});

app.post('/api/crm-settings', async (req, res) => {
  await db.saveCrmSettings(req.body);
  res.json({ success: true, settings: req.body });
});

// =================== SIP TRUNKS ===================
app.get('/api/sip-trunks', async (req, res) => {
  try {
    const trunks = await db.getSipTrunks();
    res.json(trunks || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sip-trunks', async (req, res) => {
  try {
    const result = await db.saveSipTrunk(req.body);
    res.json({ success: true, trunks: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sip-trunks/:id', async (req, res) => {
  try {
    await db.deleteSipTrunk(req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =================== CALLING EXTENSIONS ===================
app.get('/api/calling-extensions', async (req, res) => {
  try {
    const exts = await db.getCallingExtensions();
    res.json(exts || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/calling-extensions', async (req, res) => {
  try {
    const result = await db.saveCallingExtension(req.body);
    res.json({ success: true, extensions: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/calling-extensions/:id', async (req, res) => {
  try {
    await db.deleteCallingExtension(req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/crm-settings/favicon', upload.single('favicon'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }
    const imageUrl = `/api/uploads/${req.file.filename}`;

    const current = (await db.getCrmSettings()) || {};
    current.logoImage = imageUrl;
    await db.saveCrmSettings(current);

    res.json({ success: true, url: imageUrl, uploadUrl: imageUrl });
  } catch (err) {
    console.error('Favicon update error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/asterisk-recordings/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[A-Za-z0-9._-]+$/.test(filename)) return res.status(400).json({ error: 'Invalid filename' });
  const filePath = path.join(ASTERISK_RECORDINGS_DIR, filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Not found' });
  try {
    const stat = fs.statSync(filePath);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    return res.sendFile(filePath, { dotfiles: 'deny' }, (err) => { if (err && !res.headersSent) res.status(500).json({ error: 'Failed to send' }); });
  } catch(err) { return res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/recordings/upload', async (req, res) => {
  const { callId, audio } = req.body;
  if (!callId || !audio) return res.status(400).json({ error: 'Missing callId or audio' });
  try {
    const buffer = Buffer.from(audio, 'base64');
    fs.writeFileSync(path.join(recDir, `${callId}.webm`), buffer);
    const calls = await db.getCalls();
    const targetCall = calls.find(c => String(c.id) === String(callId));
    if (targetCall) {
      targetCall.recordingFile = `${callId}.webm`;
      await db.addCall(targetCall);
    }
    res.json({ success: true, file: `${callId}.webm` });
  } catch(err) { res.status(500).json({ error: 'Failed to save' }); }
});

// =================== CHATS ===================
app.get('/api/chats', async (req, res) => {
  const chats = await db.getChats();
  res.json(chats || []);
});

app.post('/api/chats', async (req, res) => {
  await db.addChat(req.body);
  res.json({ success: true });
});

app.delete('/api/chats/:id', async (req, res) => {
  await db.deleteChat(req.params.id);
  res.json({ success: true });
});

app.delete('/api/chats/conversation/:user1/:user2', async (req, res) => {
  await db.deleteConversation(req.params.user1, req.params.user2);
  res.json({ success: true });
});

// =================== POLICIES ===================
app.get('/api/policies', async (req, res) => {
  const policies = await db.getPolicies();
  res.json(policies || []);
});

app.post('/api/policies', async (req, res) => {
  if (Array.isArray(req.body)) {
    for (const p of req.body) await db.savePolicy(p);
  } else {
    await db.savePolicy(req.body);
  }
  res.json({ success: true });
});

app.delete('/api/policies/:id', async (req, res) => {
  await db.deletePolicy(req.params.id);
  res.json({ success: true });
});

// =================== LOGS ===================
app.get(['/api/logs', '/api/system-logs'], async (req, res) => {
  const logs = await db.getLogs();
  res.json(logs || []);
});

app.post(['/api/logs', '/api/system-logs'], async (req, res) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  const newLog = await db.addLog({ ...req.body, ip_address: ip });
  res.json({ success: true, log: newLog });
});

app.delete(['/api/logs', '/api/system-logs'], async (req, res) => {
  await db.clearLogs();
  res.json({ success: true });
});

// =================== PING ===================
app.post('/api/ping', (req, res) => {
  const { username } = req.body;
  if (username) onlineUsers[username] = Date.now();
  const now = Date.now();
  for (const u in onlineUsers) { if (now - onlineUsers[u] > 60000) delete onlineUsers[u]; }
  res.json({ online: Object.keys(onlineUsers) });
});

// =================== CONTACTS ===================
app.get('/api/contacts', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');

  const contacts = await db.getContacts();
  const now = new Date();
  const modified = [];

  contacts.forEach(c => {
    if ((c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED' || c.status === 'FREE TRIAL' || c.status === 'FREE TRIAL EXPIRED') && c.expirationDate) {
      let ymd = String(c.expirationDate).trim();
      if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(ymd)) {
        const p = ymd.split(/[\/\-]/);
        ymd = `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
      }
      const dateParts = ymd.slice(0, 10).split('-');
      if (dateParts.length === 3) {
        const exp = new Date(parseInt(dateParts[0], 10), parseInt(dateParts[1], 10) - 1, parseInt(dateParts[2], 10));
        if (c.followUpTime && /^\d{1,2}:\d{2}/.test(c.followUpTime)) {
          const parts = c.followUpTime.split(':');
          exp.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
        } else {
          exp.setHours(23, 59, 59, 999);
        }
        if (now > exp) {
          if (c.status === 'FOLLOW UP' || c.status === 'FREE TRIAL') {
            c.status = c.status === 'FOLLOW UP' ? 'FOLLOW UP EXPIRED' : 'FREE TRIAL EXPIRED';
            c.updatedAt = now.toISOString();
            c.statusUpdatedBy = 'System';
            modified.push(c);
          }
        } else {
          if (c.status === 'FOLLOW UP EXPIRED') {
            c.status = 'FOLLOW UP';
            c.updatedAt = now.toISOString();
            c.statusUpdatedBy = 'System';
            modified.push(c);
          } else if (c.status === 'FREE TRIAL EXPIRED') {
            c.status = 'FREE TRIAL';
            c.updatedAt = now.toISOString();
            c.statusUpdatedBy = 'System';
            modified.push(c);
          }
        }
      }
    }
  });

  for (const mc of modified) {
    await db.saveContact(mc);
  }

  res.json(contacts || []);
});

app.post('/api/contacts', async (req, res) => {
  const contacts = Array.isArray(req.body) ? req.body : [req.body];
  await db.saveContacts(contacts);
  res.json({ success: true, count: contacts.length });
});

const normalizePhone = (p) => {
  const str = String(p || '').trim().toUpperCase();
  if (!str || str === 'NA' || str === 'N/A' || str === '-' || str === 'NULL' || str === 'NONE') return '';
  const digits = str.replace(/\D/g, '');
  if (digits.length < 5) return '';
  return digits.slice(-10);
};

app.post('/api/contacts/add', async (req, res) => {
  const newContacts = req.body;
  const contacts = await db.getContacts();
  const incomingList = Array.isArray(newContacts) ? newContacts : [newContacts];

  const existingPhones = new Set();
  let maxContactId = 1784702650000;
  contacts.forEach(c => {
    if (c.phone) {
      const n = normalizePhone(c.phone);
      if (n) existingPhones.add(n);
    }
    const num = Number(c.id);
    if (!isNaN(num) && num > maxContactId) maxContactId = num;
  });

  const added = [], skipped = [], seen = new Set();
  for (const c of incomingList) {
    if (!c.id || contacts.some(existing => String(existing.id) === String(c.id)) || added.some(a => String(a.id) === String(c.id))) {
      maxContactId++;
      c.id = maxContactId;
    }
    if (!c.phone) {
      added.push(c);
      await db.saveContact(c);
      continue;
    }
    const clean = normalizePhone(c.phone);
    if (!clean) {
      added.push(c);
      await db.saveContact(c);
      continue;
    }

    // SPECIAL HANDLING FOR SALES ORDERS: Never discard or skip a Sales Order
    if (c.status === 'SALES ORDER') {
      const existing = contacts.find(ex => clean && normalizePhone(ex.phone) === clean);
      if (existing) {
        const updated = {
          ...existing,
          ...c,
          id: existing.id,
          status: 'SALES ORDER',
          phone: c.phone || existing.phone,
          amount: c.amount !== undefined ? (Number(String(c.amount).replace(/,/g, '')) || 0) : (existing.amount || 0),
          paymentMode: c.paymentMode || existing.paymentMode || 'Half and Half',
          executionDate: c.executionDate || existing.executionDate,
          approvalStatus: c.approvalStatus || existing.approvalStatus || 'APPROVED',
          approvedAt: c.approvedAt || existing.approvedAt || (c.approvalStatus === 'APPROVED' ? new Date().toISOString() : null),
          assignedTo: c.assignedTo || existing.assignedTo,
          description: c.description || existing.description,
          location: c.location || existing.location,
          updatedAt: new Date().toISOString()
        };
        await db.saveContact(updated);
        added.push(updated);
        continue;
      } else {
        c.amount = c.amount !== undefined ? (Number(String(c.amount).replace(/,/g, '')) || 0) : 0;
        await db.saveContact(c);
        added.push(c);
        seen.add(clean);
        continue;
      }
    }

    if (existingPhones.has(clean) || seen.has(clean)) {
      skipped.push(c);
      continue;
    }
    added.push(c);
    seen.add(clean);
    await db.saveContact(c);
  }

  res.json({ success: true, added, skipped, skippedCount: skipped.length });
});

app.post('/api/contacts/claim', async (req, res) => {
  const { username, count, pool } = req.body;
  if (!username || !count) return res.json({ success: false, message: 'Missing parameters' });
  const contacts = await db.getContacts();
  let claimedCount = 0;
  const targetPool = pool || 'FRESH';
  const assignedPhones = new Set(), assignedNames = new Set();

  contacts.forEach(c => {
    if (c.assignedTo && c.assignedTo !== 'Unassigned' && c.assignedTo !== '') {
      if (c.phone) assignedPhones.add(String(c.phone).replace(/\D/g, ''));
      if (c.name) assignedNames.add(String(c.name).trim().toUpperCase());
    }
  });

  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    if ((!c.assignedTo || c.assignedTo === 'Unassigned' || c.assignedTo === '') && (targetPool === 'ALL' || c.pool === targetPool)) {
      const ph = c.phone ? String(c.phone).replace(/\D/g, '') : '';
      const nm = c.name ? String(c.name).trim().toUpperCase() : '';
      if (ph && assignedPhones.has(ph)) continue;
      if (nm && assignedNames.has(nm)) continue;
      c.assignedTo = username;
      if (ph) assignedPhones.add(ph);
      if (nm) assignedNames.add(nm);
      claimedCount++;
      await db.saveContact(c);
      if (claimedCount >= count) break;
    }
  }

  res.json({ success: true, claimed: claimedCount });
});

app.put('/api/contacts/:id', async (req, res) => {
  const { id } = req.params;
  const contacts = await db.getContacts();
  const contact = contacts.find(c => String(c.id) === String(id));
  if (!contact) return res.status(404).json({ success: false, error: 'Contact not found' });

  const payload = { ...req.body };
  if (payload.phone && payload.status !== 'SALES ORDER' && contact.status !== 'SALES ORDER') {
    const newNorm = String(payload.phone).replace(/\D/g, '').slice(-10);
    if (newNorm && contacts.some(c => String(c.id) !== String(id) && c.phone && String(c.phone).replace(/\D/g, '').slice(-10) === newNorm)) {
      return res.status(400).json({ success: false, error: 'This phone number is already allotted to another contact.' });
    }
  }

  if (payload.approvalStatus === 'APPROVED' && contact.approvalStatus !== 'APPROVED') {
    if (!contact.executionDate && !payload.executionDate) {
      const now = new Date();
      payload.executionDate = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }
    if (!payload.approvedAt) {
      payload.approvedAt = new Date().toISOString();
    }
  }

  payload.updatedAt = new Date().toISOString();
  const updatedContact = { ...contact, ...payload };
  await db.saveContact(updatedContact);
  res.json({ success: true, contact: updatedContact });
});

app.delete('/api/contacts/:id', async (req, res) => {
  const ok = await db.deleteContact(req.params.id);
  if (ok) res.json({ success: true });
  else res.status(404).json({ error: 'Contact not found' });
});

// =================== DEDICATED SALES ORDERS ===================
app.get('/api/sales-orders', async (req, res) => {
  const contacts = await db.getContacts();
  res.json(contacts.filter(c => c.status === 'SALES ORDER'));
});

app.post('/api/sales-orders', async (req, res) => {
  try {
    const data = req.body;
    const phone = data.phone || data.number;
    if (!phone) {
      return res.status(400).json({ success: false, error: 'Phone number is required' });
    }
    const cleanPhone = normalizePhone(phone);
    const contacts = await db.getContacts();

    // Check if an existing contact with this phone exists
    const existing = cleanPhone ? contacts.find(c => normalizePhone(c.phone) === cleanPhone) : null;

    const orderId = data.id || (existing ? existing.id : (Date.now() + Math.floor(Math.random() * 10000)));
    const today = new Date().toISOString().split('T')[0];
    const approvalStatus = data.approvalStatus || 'APPROVED';

    const orderRecord = {
      ...(existing || {}),
      ...data,
      id: orderId,
      name: data.name || (existing ? existing.name : ''),
      phone: phone,
      location: data.location || (existing ? existing.location : ''),
      description: data.description || (existing ? existing.description : ''),
      status: 'SALES ORDER',
      amount: data.amount !== undefined ? (Number(String(data.amount).replace(/,/g, '')) || 0) : (existing?.amount || 0),
      paymentMode: data.paymentMode || (existing ? existing.paymentMode : 'Half and Half'),
      executionDate: data.executionDate || today,
      assignedTo: data.assignedTo || (existing ? existing.assignedTo : 'admin'),
      approvalStatus: approvalStatus,
      approvedAt: approvalStatus === 'APPROVED' ? (data.approvedAt || new Date().toISOString()) : null,
      updatedAt: new Date().toISOString()
    };

    if (!existing) {
      orderRecord.createdAt = data.createdAt || new Date().toISOString();
    }

    await db.saveContact(orderRecord);
    res.json({ success: true, order: orderRecord, added: [orderRecord] });
  } catch (err) {
    console.error('Error creating sales order:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/contacts/pool/:poolName', async (req, res) => {
  const { poolName } = req.params;
  const beforeCount = (await db.getContacts()).length;
  await db.deleteContactsByPool(poolName);
  const afterCount = (await db.getContacts()).length;
  res.json({ success: true, deletedCount: beforeCount - afterCount });
});

app.delete('/api/contacts/batch/:batchId', async (req, res) => {
  const beforeCount = (await db.getContacts()).length;
  await db.deleteContactsByBatch(req.params.batchId);
  const afterCount = (await db.getContacts()).length;
  res.json({ success: true, deletedCount: beforeCount - afterCount });
});

app.post('/api/contacts/disposition', async (req, res) => {
  const { id, number, status, notes } = req.body;
  const contacts = await db.getContacts();
  let contact = id ? contacts.find(c => String(c.id) === String(id)) : null;

  if (!contact) {
    contact = contacts.find(c => {
      if (!c.phone) return false;
      const dbPhone = String(c.phone).replace(/\D/g, '');
      const reqPhone = String(number).replace(/\D/g, '');
      return dbPhone === reqPhone || dbPhone.includes(reqPhone) || reqPhone.includes(dbPhone);
    });
  }

  const now = new Date().toISOString();
  if (contact) {
    contact.status = status;
    if (notes) contact.notes = (contact.notes ? contact.notes + '\n' : '') + notes;
    contact.lastContacted = now;
    contact.updatedAt = now;
    await db.saveContact(contact);
    res.json({ success: true, contact });
  } else {
    const newContact = {
      id: Date.now(),
      name: 'Manual Dial',
      phone: String(number),
      status,
      description: notes || '',
      notes: notes || '',
      lastContacted: now,
      updatedAt: now,
      pool: 'OUTBOUND',
      assignedTo: req.body.username || 'Unknown'
    };
    await db.saveContact(newContact);
    res.json({ success: true, contact: newContact });
  }
});

// =================== DATA RECYCLING & REASSIGNMENT ===================
app.get('/api/contacts/recycle-stats', async (req, res) => {
  const contacts = await db.getContacts();

  let npcCount = 0;
  let callBackCount = 0;
  let switchOffCount = 0;
  let busyCount = 0;
  let notReachableCount = 0;
  let otherUnreachedCount = 0;
  let unreadCount = 0;

  const userStats = {};

  contacts.forEach(c => {
    const s = (c.status || '').trim().toUpperCase();
    const u = c.assignedTo && c.assignedTo.trim() !== '' && c.assignedTo !== 'Unassigned' ? c.assignedTo : 'Unassigned';

    if (!userStats[u]) {
      userStats[u] = { total: 0, npc: 0, callBack: 0, unreached: 0, unread: 0 };
    }
    userStats[u].total++;

    if (s === 'NPC') {
      npcCount++;
      userStats[u].npc++;
    } else if (s === 'CALL BACK') {
      callBackCount++;
      userStats[u].callBack++;
    } else if (s === 'SWITCH OFF') {
      switchOffCount++;
      userStats[u].unreached++;
    } else if (s === 'BUSY TONE') {
      busyCount++;
      userStats[u].unreached++;
    } else if (s === 'NOT REACHABLE') {
      notReachableCount++;
      userStats[u].unreached++;
    } else if (['VOICE MAIL', 'CALL CUT', 'DND', 'NOT INTERESTED'].includes(s)) {
      otherUnreachedCount++;
      userStats[u].unreached++;
    } else if (!s || s === 'NEW' || s === 'UNREAD') {
      unreadCount++;
      userStats[u].unread++;
    }
  });

  res.json({
    success: true,
    totalContacts: contacts.length,
    npcCount,
    callBackCount,
    switchOffCount,
    busyCount,
    notReachableCount,
    totalUnreached: npcCount + callBackCount + switchOffCount + busyCount + notReachableCount + otherUnreachedCount,
    unreadCount,
    userStats
  });
});

app.post('/api/contacts/recycle', async (req, res) => {
  const {
    statuses = [],
    sourceUser = 'ALL',
    sourcePool = 'ALL',
    olderThanDays = 0,
    targetPool = 'POTENTIAL',
    targetType = 'POOL',
    targetUser = '',
    resetStatusTo = 'NEW'
  } = req.body;

  const contacts = await db.getContacts();
  const now = new Date();
  const nowMs = now.getTime();
  const normalizedStatuses = (statuses || []).map(s => String(s).trim().toUpperCase());

  let recycledCount = 0;

  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    const cStatus = (c.status || '').trim().toUpperCase();

    if (normalizedStatuses.length > 0) {
      if (normalizedStatuses.includes('UNREAD') && (!cStatus || cStatus === 'NEW' || cStatus === 'UNREAD')) {
        // match unread
      } else if (!normalizedStatuses.includes(cStatus)) {
        continue;
      }
    }
    if (sourceUser !== 'ALL' && (c.assignedTo || '').trim().toLowerCase() !== sourceUser.trim().toLowerCase()) continue;
    if (sourcePool && sourcePool !== 'ALL' && (c.pool || '').trim().toUpperCase() !== sourcePool.trim().toUpperCase()) continue;

    if (olderThanDays > 0) {
      const dateStr = c.updatedAt || c.lastContacted || c.claimedAt;
      if (dateStr) {
        const contactTime = new Date(dateStr).getTime();
        if (!isNaN(contactTime)) {
          const diffDays = (nowMs - contactTime) / (1000 * 60 * 60 * 24);
          if (diffDays < olderThanDays) continue;
        }
      }
    }

    c.previousStatus = c.status || 'NEW';
    c.previousAssignedTo = c.assignedTo || 'Unassigned';
    c.recycleCount = (c.recycleCount || 0) + 1;
    c.recycledAt = now.toISOString();
    c.status = resetStatusTo || 'NEW';
    c.updatedAt = now.toISOString();

    if (targetType === 'INDIVIDUAL' && targetUser) {
      c.assignedTo = targetUser;
      c.claimedAt = now.toISOString();
    } else {
      c.assignedTo = '';
      c.pool = targetPool || 'POTENTIAL';
      c.claimedAt = null;
    }

    await db.saveContact(c);
    recycledCount++;
  }

  const destinationDesc = targetType === 'INDIVIDUAL' && targetUser 
    ? `assigned directly to agent "${targetUser}"` 
    : `recycled into "${targetPool}" pool`;

  res.json({
    success: true,
    count: recycledCount,
    message: `Successfully reused ${recycledCount} lead(s) and ${destinationDesc}!`
  });
});

app.post('/api/contacts/reassign', async (req, res) => {
  const {
    fromUser,
    toUser,
    targetPool = 'POTENTIAL',
    filterType = 'ALL',
    limit = 0
  } = req.body;

  if (!fromUser) {
    return res.status(400).json({ success: false, message: 'Source user is required.' });
  }

  const contacts = await db.getContacts();
  const now = new Date();
  let count = 0;

  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    if ((c.assignedTo || '').trim().toLowerCase() !== fromUser.trim().toLowerCase()) continue;

    const s = (c.status || '').trim().toUpperCase();

    if (filterType === 'UNREAD') {
      if (s && s !== 'NEW' && s !== 'UNREAD') continue;
    } else if (filterType === 'NPC_CALLBACK') {
      if (s !== 'NPC' && s !== 'CALL BACK') continue;
    } else if (filterType === 'ALL_UNREACHED') {
      const unreached = ['NPC', 'CALL BACK', 'SWITCH OFF', 'BUSY TONE', 'NOT REACHABLE', 'VOICE MAIL', 'CALL CUT'];
      if (!unreached.includes(s)) continue;
    }

    c.previousAssignedTo = c.assignedTo;
    c.previousStatus = c.status;
    c.updatedAt = now.toISOString();
    c.reassignedAt = now.toISOString();

    if (toUser && toUser !== 'POOL') {
      c.assignedTo = toUser;
      c.status = 'NEW';
    } else {
      c.assignedTo = '';
      c.status = 'NEW';
      c.pool = targetPool || 'POTENTIAL';
    }

    await db.saveContact(c);
    count++;
    if (limit > 0 && count >= limit) break;
  }

  const destName = (toUser && toUser !== 'POOL') ? `User "${toUser}"` : `${targetPool} Pool`;
  res.json({
    success: true,
    count,
    message: `Successfully transferred ${count} leads from "${fromUser}" to ${destName}!`
  });
});

app.post('/api/claim', async (req, res) => {
  const { poolName, username, count } = req.body;
  if (!poolName || !username) {
    return res.json({ success: false, message: 'Pool name and username are required.' });
  }

  const contacts = await db.getContacts();
  const limits = await db.getPoolLimits();
  const poolRule = limits[poolName] || { batch_size: 10, max_total: 600, max_unread: 10 };

  const claimCount = Number(count) || poolRule.batch_size || 10;
  const maxTotal = poolRule.max_total || 600;

  // Check user active unread leads
  const activeLeads = contacts.filter(c => {
    if (c.assignedTo !== username) return false;
    const s = (c.status || '').toUpperCase();
    return !s || s.trim() === '' || s === 'NEW' || s === 'UNREAD';
  });

  if (activeLeads.length > 0) {
    return res.json({
      success: false,
      message: `You still have ${activeLeads.length} unread leads! Please complete them before claiming more.`
    });
  }

  const userTotalInPool = contacts.filter(c => c.assignedTo === username && c.pool === poolName).length;
  if (maxTotal && userTotalInPool >= maxTotal) {
    return res.json({
      success: false,
      message: `You have reached your maximum quota of ${maxTotal} leads for ${poolName} pool.`
    });
  }

  const assignedPhones = new Set(), assignedNames = new Set();
  contacts.forEach(c => {
    if (c.assignedTo && c.assignedTo !== 'Unassigned' && c.assignedTo.trim() !== '') {
      if (c.phone) assignedPhones.add(String(c.phone).replace(/\D/g, ''));
      if (c.name) assignedNames.add(String(c.name).trim().toUpperCase());
    }
  });

  const available = [];
  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    if ((!c.assignedTo || c.assignedTo === 'Unassigned' || c.assignedTo.trim() === '') && c.pool === poolName) {
      const ph = c.phone ? String(c.phone).replace(/\D/g, '') : '';
      const nm = c.name ? String(c.name).trim().toUpperCase() : '';
      if (ph && assignedPhones.has(ph)) continue;
      if (nm && assignedNames.has(nm)) continue;
      if (ph) assignedPhones.add(ph);
      if (nm) assignedNames.add(nm);
      available.push(c);
      if (available.length >= claimCount) break;
    }
  }

  if (available.length === 0) {
    return res.json({ success: false, message: `No more unassigned leads available in ${poolName} pool!` });
  }

  const now = new Date().toISOString();
  for (const tc of available) {
    tc.assignedTo = username;
    tc.status = 'NEW';
    tc.claimedAt = now;
    tc.updatedAt = now;
    await db.saveContact(tc);
  }

  res.json({
    success: true,
    claimed: available,
    message: `Successfully claimed ${available.length} leads from ${poolName}!`
  });
});

// =================== POOL LIMITS ===================
app.get('/api/pool-limits', async (req, res) => {
  const limits = await db.getPoolLimits();
  res.json(limits || DEFAULT_POOL_LIMITS);
});

app.post('/api/pool-limits', async (req, res) => {
  const { pool_name, batch_size, max_total, max_unread } = req.body;
  if (!pool_name) return res.status(400).json({ success: false, message: 'Pool name required' });
  const lim = {
    batch_size: parseInt(batch_size, 10) || 10,
    max_total: parseInt(max_total, 10) || 600,
    max_unread: parseInt(max_unread, 10) || 10
  };
  await db.savePoolLimit(pool_name, lim);
  const updatedLimits = await db.getPoolLimits();
  res.json({ success: true, poolLimits: updatedLimits });
});

app.delete('/api/pool-limits/:poolName', async (req, res) => {
  await db.deletePoolLimit(req.params.poolName);
  res.json({ success: true });
});

// =================== ROLES ===================
app.get('/api/roles', async (req, res) => {
  const roles = await db.getRoles();
  res.json(roles && roles.length > 0 ? roles : INITIAL_ROLES);
});

app.post('/api/roles', async (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Array required' });
  await db.saveRoles(req.body);
  res.json({ success: true, roles: req.body });
});

// =================== USERS ===================
app.get('/api/users', async (req, res) => {
  res.setHeader('X-Server-Time', Date.now().toString());
  const users = await db.getUsers();
  res.json(users || []);
});

app.post('/api/users', async (req, res) => {
  let usersList;
  if (Array.isArray(req.body)) {
    usersList = req.body;
    for (const u of usersList) {
      await db.saveUser(u);
    }
  } else if (req.body && typeof req.body === 'object') {
    const newUser = { id: req.body.id || Date.now(), ...req.body };
    await db.saveUser(newUser);
    usersList = await db.getUsers();
  } else {
    return res.status(400).json({ error: 'Invalid user payload' });
  }

  // Clean orphaned team members
  const teams = await db.getTeams();
  for (const team of teams) {
    let modified = false;
    if (team.assignedUsers) {
      const orig = team.assignedUsers.length;
      team.assignedUsers = team.assignedUsers.filter(uid => usersList.some(u => String(u.number) === String(uid)));
      if (team.assignedUsers.length !== orig) {
        team.nodes = team.assignedUsers.length;
        modified = true;
      }
    }
    if (team.commander && team.commander !== 'UNASSIGNED') {
      const exists = usersList.some(u =>
        (u.username || '').toUpperCase() === team.commander.toUpperCase() ||
        (u.number || '').toUpperCase() === team.commander.toUpperCase()
      );
      if (!exists) {
        team.commander = 'UNASSIGNED';
        modified = true;
      }
    }
    if (modified) await db.saveTeam(team);
  }

  res.json({ success: true, count: usersList.length, user: Array.isArray(req.body) ? undefined : req.body });
});

app.put('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const users = await db.getUsers();
  const user = users.find(u => String(u.id) === String(id) || String(u.number) === String(id) || String(u.username) === String(id));
  if (user) {
    const updated = { ...user, ...req.body };
    await db.saveUser(updated);
    res.json({ success: true, user: updated });
  } else {
    res.status(404).json({ error: 'User not found' });
  }
});

app.delete('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const targetId = decodeURIComponent(id);
  await db.deleteUser(targetId);

  // Unassign from teams
  const teams = await db.getTeams();
  for (const t of teams) {
    let modified = false;
    if (t.assignedUsers) {
      const orig = t.assignedUsers.length;
      t.assignedUsers = t.assignedUsers.filter(uid => String(uid) !== String(targetId));
      if (t.assignedUsers.length !== orig) {
        t.nodes = t.assignedUsers.length;
        modified = true;
      }
    }
    if (t.commander && (t.commander.toLowerCase() === targetId.toLowerCase() || t.commander === targetId)) {
      t.commander = 'UNASSIGNED';
      modified = true;
    }
    if (modified) await db.saveTeam(t);
  }

  // Unassign from contacts
  const contacts = await db.getContacts();
  for (const c of contacts) {
    if ((c.assignedTo || '').trim().toLowerCase() === targetId.toLowerCase()) {
      c.assignedTo = 'Unassigned';
      await db.saveContact(c);
    }
  }

  res.json({ success: true });
});

app.post('/api/users/heartbeat', async (req, res) => {
  const { username, isOnCall } = req.body;
  if (username) {
    const users = await db.getUsers();
    const u = users.find(user => user.username === username || user.number === username);
    if (u) {
      const now = Date.now();
      const offset = new Date().getTimezoneOffset();
      const dateStr = new Date(now - offset * 60000).toISOString().split('T')[0];
      if (!u.activeTimeHistory) u.activeTimeHistory = {};
      if (u.lastActive) {
        const lastDate = new Date(u.lastActive - offset * 60000).toISOString().split('T')[0];
        if (lastDate !== dateStr) { u.activeTime = '0h 0m'; u.activeTimeSeconds = 0; }
        const diff = now - u.lastActive;
        if (diff > 0 && diff < 90000) {
          let secs = u.activeTimeHistory[dateStr] || 0;
          secs += Math.round(diff / 1000);
          u.activeTimeHistory[dateStr] = secs;
          u.activeTimeSeconds = secs;
          u.activeTime = `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m`;
        }
      } else {
        if (u.activeTimeHistory[dateStr] === undefined) u.activeTimeHistory[dateStr] = parseActiveTime(u.activeTime);
      }
      u.lastActive = now;
      if (isOnCall !== undefined) {
        const wasOnCall = !!u.isOnCall;
        u.isOnCall = isOnCall;
        if (wasOnCall && !isOnCall) {
          u.idleSince = now;
        } else if (!wasOnCall && isOnCall) {
          u.idleSince = null;
        }
        if (!isOnCall && !u.idleSince) {
          u.idleSince = now;
        }
      }
      await db.saveUser(u);
    }
  }
  res.json({ success: true });
});

// =================== CALLS ===================
app.get('/api/calls', async (req, res) => {
  const calls = await db.getCalls();
  res.json(calls || []);
});

app.post('/api/calls', async (req, res) => {
  const call = await db.addCall(req.body);
  res.json({ success: true, call });
});

app.delete('/api/calls/demo', async (req, res) => {
  await db.deleteDemoCalls();
  res.json({ success: true });
});

app.delete('/api/calls/:id', async (req, res) => {
  await db.deleteCall(req.params.id);
  res.json({ success: true });
});

// =================== INBOX ===================
app.get('/api/inbox', async (req, res) => {
  const inbox = await db.getInbox();
  res.json(inbox || []);
});

app.post('/api/inbox/read-all', async (req, res) => {
  const { username, role } = req.body || {};
  const messages = await db.getInbox();
  const userUpper = (username || '').trim().toUpperCase();
  const roleTag = `ROLE:${(role || '').trim().toUpperCase()}`;
  const isAdmin = userUpper.includes('ADMIN') || roleTag.includes('ADMIN');

  for (const m of messages) {
    if (m.status === 'draft' || m.status === 'trash') continue;
    const toRaw = m.to || m.recipient || '';
    const ccRaw = m.cc || '';
    const targets = [...toRaw.split(','), ...ccRaw.split(',')].map(s => s.trim().toUpperCase()).filter(Boolean);

    const isRecipient = targets.some(target => {
      if (target === 'ALL' || target === 'ROLE:ALL') return true;
      if (isAdmin && (target === 'ADMIN' || target === 'ROLE:ADMIN' || target.includes('ADMIN'))) return true;
      if (userUpper && target === userUpper) return true;
      if (roleTag && target === roleTag) return true;
      return false;
    });

    if (isRecipient) {
      m.isRead = true;
      if (!m.readBy) m.readBy = [];
      if (userUpper && !m.readBy.includes(userUpper)) m.readBy.push(userUpper);
      await db.saveInboxMessage(m);
    }
  }

  res.json({ success: true });
});

app.post('/api/inbox', async (req, res) => {
  await db.saveInboxMessage(req.body);
  res.json({ success: true, message: req.body });
});

app.delete('/api/inbox/:id', async (req, res) => {
  await db.deleteInboxMessage(req.params.id);
  res.json({ success: true });
});

// =================== TEAMS ===================
app.get('/api/teams', async (req, res) => {
  const teams = await db.getTeams();
  res.json(teams || []);
});

app.post('/api/teams', async (req, res) => {
  await db.saveTeam(req.body);
  res.json({ success: true, team: req.body });
});

app.put('/api/teams/:id', async (req, res) => {
  await db.saveTeam({ id: req.params.id, ...req.body });
  res.json({ success: true, team: req.body });
});

app.delete('/api/teams/:id', async (req, res) => {
  await db.deleteTeam(req.params.id);
  res.json({ success: true });
});

// =================== HRM ===================
app.get('/api/hrm', async (req, res) => {
  const candidates = await db.getHrmCandidates();
  res.json(candidates || []);
});

app.post('/api/hrm', async (req, res) => {
  const candidate = { id: Date.now().toString(), ...req.body };
  await db.saveHrmCandidate(candidate);
  res.json({ success: true, candidate });
});

app.put('/api/hrm/:id', async (req, res) => {
  const candidate = { id: req.params.id, ...req.body };
  await db.saveHrmCandidate(candidate);
  res.json({ success: true, candidate });
});

app.delete('/api/hrm/:id', async (req, res) => {
  await db.deleteHrmCandidate(req.params.id);
  res.json({ success: true });
});

// =================== BLACKLIST ===================
app.get('/api/blacklist', async (req, res) => {
  try {
    const list = await db.getBlacklist();
    res.json(list || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/blacklist', async (req, res) => {
  try {
    const item = { id: req.body.id || Date.now().toString(), ...req.body };
    await db.saveBlacklistItem(item);
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/blacklist/:id', async (req, res) => {
  try {
    const item = { id: req.params.id, ...req.body };
    await db.saveBlacklistItem(item);
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/blacklist/:id', async (req, res) => {
  try {
    await db.deleteBlacklistItem(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =================== WHATSAPP ===================
app.get('/api/whatsapp/webhook', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token === WA_VERIFY_TOKEN) res.status(200).send(challenge);
  else res.status(403).json({ error: 'Verification failed' });
});

app.post('/api/whatsapp/webhook', async (req, res) => {
  const body = req.body;
  if (body.object === 'whatsapp_business_account') {
    body.entry?.forEach(async (entry) => {
      entry.changes?.forEach(async (change) => {
        const value = change.value;
        if (value.messages) {
          for (const msg of value.messages) {
            const from = msg.from;
            const text = msg.type === 'text' ? msg.text.body : msg.type === 'image' ? '📷 Image' : msg.type === 'audio' ? '🎵 Audio' : msg.type === 'document' ? '📄 Document' : msg.type === 'video' ? '🎥 Video' : msg.type === 'location' ? '📍 Location' : msg.type;
            const profileName = value.contacts?.find(c => c.wa_id === from)?.profile?.name || from;
            const newMsg = { id: msg.id, from, profileName, text, type: msg.type, direction: 'inbound', timestamp: new Date(parseInt(msg.timestamp, 10) * 1000).toISOString(), status: 'received', read: false };
            await db.addWhatsAppMessage(newMsg);
          }
        }
      });
    });
  }
  res.status(200).json({ status: 'ok' });
});

app.get('/api/whatsapp/conversations', async (req, res) => {
  const messages = await db.getWhatsAppMessages();
  const contacts = await db.getContacts();
  const agentUsername = req.query.agentUsername || '';
  const isAdmin = req.query.isAdmin === 'true';
  const convMap = {};

  messages.forEach(msg => {
    const contactNum = msg.direction === 'inbound' ? msg.from : msg.to;
    if (!contactNum) return;
    if (!convMap[contactNum]) {
      const crmContact = contacts.find(c => {
        const ph = (c.phone || '').replace(/\D/g, '');
        const mn = contactNum.replace(/\D/g, '');
        return ph.endsWith(mn.slice(-10)) || mn.endsWith(ph.slice(-10));
      });
      convMap[contactNum] = { contactNumber: contactNum, profileName: msg.profileName || contactNum, assignedTo: crmContact?.assignedTo || null, crmContactName: crmContact?.name || null, messages: [], lastMessage: null, unreadCount: 0 };
    }
    convMap[contactNum].messages.push(msg);
    convMap[contactNum].lastMessage = msg;
    if (!msg.read && msg.direction === 'inbound') convMap[contactNum].unreadCount++;
  });

  let conversations = Object.values(convMap);
  if (!isAdmin && agentUsername) {
    conversations = conversations.filter(c => c.assignedTo && String(c.assignedTo).toLowerCase().trim() === String(agentUsername).toLowerCase().trim());
  }
  conversations.sort((a, b) => new Date(b.lastMessage.timestamp) - new Date(a.lastMessage.timestamp));
  res.json(conversations);
});

app.post('/api/whatsapp/send', async (req, res) => {
  const { to, message, agentName } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'Missing to or message' });
  try {
    const response = await fetch(`https://graph.facebook.com/v19.0/${WA_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${WA_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body: message } })
    });
    const result = await response.json();
    if (result.messages?.[0]) {
      const outMsg = { id: result.messages[0].id, to, text: message, type: 'text', direction: 'outbound', timestamp: new Date().toISOString(), status: 'sent', read: true, agentName: agentName || 'Agent' };
      await db.addWhatsAppMessage(outMsg);
      res.json({ success: true, message: outMsg });
    } else {
      res.status(500).json({ error: result.error?.message || 'Send failed' });
    }
  } catch(err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/whatsapp/read', async (req, res) => {
  const { from } = req.body;
  if (from) await db.markWhatsAppRead(from);
  res.json({ success: true });
});

// =================== META LEAD ADS ===================
app.get('/api/meta/webhook', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token === META_VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.status(403).json({ error: 'Meta verification failed' });
  }
});

app.post('/api/meta/webhook', async (req, res) => {
  try {
    const body = req.body;
    if (body.object === 'page') {
      body.entry?.forEach(async (entry) => {
        entry.changes?.forEach(async (change) => {
          if (change.field === 'leadgen') {
            const val = change.value;
            const newContact = {
              id: Date.now() + Math.random(),
              name: 'Meta Lead',
              source: 'META_ADS',
              adName: val.ad_name || 'Meta Ad',
              formId: val.form_id,
              pool: 'FRESH',
              status: 'NEW',
              assignedTo: '',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            const processed = await runAutomation(newContact);
            await db.saveContact(processed);
          }
        });
      });
    }
    res.status(200).json({ status: 'ok' });
  } catch(err) { res.status(200).json({ status: 'ok' }); }
});

// =================== GOOGLE LEAD FORMS ===================
app.post('/api/google/leads/webhook', async (req, res) => {
  try {
    const body = req.body;
    const userColumnData = body.user_column_data || body.lead_data || [];
    const fields = {};
    userColumnData.forEach(item => { fields[item.column_name || item.column_id] = item.string_value || ''; });
    const newContact = {
      id: Date.now() + Math.random(),
      name: fields['Full Name'] || fields['full_name'] || 'Google Lead',
      phone: fields['Phone number'] || fields['phone_number'] || '',
      email: fields['Email'] || fields['email'] || '',
      source: 'GOOGLE_LEAD_FORMS',
      pool: 'FRESH',
      status: 'NEW',
      assignedTo: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: `Google Lead Form: ${body.form_name || 'Unknown'}`
    };
    const processed = await runAutomation(newContact);
    await db.saveContact(processed);
    res.status(200).json({ status: 'ok', contact: processed });
  } catch(err) { res.status(200).json({ status: 'ok' }); }
});

// =================== GMAIL LEADS ===================
app.post('/api/gmail/webhook', async (req, res) => {
  try {
    const { from, subject, body: emailBody, date } = req.body;
    const emailMatch = from.match(/<(.+)>/) || [null, from];
    const emailAddr = emailMatch[1] || from;
    const nameMatch = from.match(/^(.+?)\s*</);
    const senderName = nameMatch ? nameMatch[1].trim() : emailAddr;
    const newLead = {
      id: Date.now().toString(),
      from: emailAddr,
      name: senderName,
      subject,
      body: emailBody,
      receivedAt: date || new Date().toISOString(),
      status: 'unread',
      convertedToContact: false
    };
    await db.addGmailLead(newLead);
    res.json({ success: true, lead: newLead });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/gmail/leads', async (req, res) => {
  const leads = await db.getGmailLeads();
  res.json(leads || []);
});

app.post('/api/gmail/leads/:id/convert', async (req, res) => {
  const { id } = req.params;
  const leads = await db.getGmailLeads();
  const lead = leads.find(l => String(l.id) === String(id));
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  const newContact = {
    id: Date.now(),
    name: lead.name || lead.from,
    email: lead.from,
    phone: '',
    source: 'GMAIL',
    pool: 'FRESH',
    status: 'NEW',
    assignedTo: '',
    notes: `Gmail: ${lead.subject}\n${lead.body || ''}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const processed = await runAutomation(newContact);
  await db.saveContact(processed);
  await db.markGmailLeadConverted(id);
  res.json({ success: true, contact: processed });
});

// =================== GOOGLE SHEETS IMPORT ===================
app.post('/api/sheets/import', async (req, res) => {
  try {
    const { rows, mapping, pool: sheetPool, batchId } = req.body;
    if (!rows || !Array.isArray(rows)) return res.status(400).json({ error: 'rows array required' });
    const contacts = await db.getContacts();
    const normalizePhone = (p) => { const s = String(p || '').replace(/\D/g, ''); return s.length >= 5 ? s.slice(-10) : ''; };
    const existingPhones = new Set(contacts.map(c => normalizePhone(c.phone)).filter(Boolean));
    const added = [], skipped = [];
    const bid = batchId || `sheets_${Date.now()}`;

    for (const row of rows) {
      const contact = {
        id: Date.now() + Math.random(),
        name: row[mapping?.name || 'name'] || row.Name || row.name || '',
        phone: row[mapping?.phone || 'phone'] || row.Phone || row.phone || row['Phone Number'] || '',
        email: row[mapping?.email || 'email'] || row.Email || row.email || '',
        location: row[mapping?.location || 'location'] || row.Location || row.location || row.City || row.city || '',
        source: 'GOOGLE_SHEETS',
        pool: sheetPool || 'FRESH',
        status: 'NEW',
        assignedTo: '',
        batchId: bid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const norm = normalizePhone(contact.phone);
      if (norm && existingPhones.has(norm)) { skipped.push(contact); continue; }
      if (norm) existingPhones.add(norm);
      const processed = await runAutomation(contact);
      await db.saveContact(processed);
      added.push(processed);
    }

    res.json({ success: true, added: added.length, skipped: skipped.length, batchId: bid });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// =================== GOOGLE CALENDAR ===================
app.get('/api/calendar/followups', async (req, res) => {
  const contacts = await db.getContacts();
  const followups = contacts.filter(c => c.followUpDate || c.status === 'FOLLOW UP' || c.status === 'FREE TRIAL')
    .map(c => ({ id: c.id, name: c.name, phone: c.phone, status: c.status, followUpDate: c.followUpDate || c.expirationDate, assignedTo: c.assignedTo }));
  res.json(followups);
});

app.post('/api/calendar/sync', async (req, res) => {
  try {
    const { contactId, followUpDate } = req.body;
    const contacts = await db.getContacts();
    const contact = contacts.find(c => String(c.id) === String(contactId));
    if (contact) {
      contact.followUpDate = followUpDate;
      contact.calendarSynced = true;
      contact.updatedAt = new Date().toISOString();
      await db.saveContact(contact);
    }
    res.json({ success: true, message: 'Follow-up date saved.' });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// =================== RAZORPAY ===================
app.post('/api/razorpay/webhook', async (req, res) => {
  try {
    const event = req.body;
    if (event.event === 'payment.captured' || event.event === 'payment.authorized') {
      const payment = event.payload?.payment?.entity || {};
      const payRecord = {
        id: payment.id || Date.now().toString(),
        event: event.event,
        amount: (payment.amount || 0) / 100,
        currency: payment.currency || 'INR',
        status: payment.status || 'captured',
        customerName: payment.notes?.name || payment.email || 'Unknown',
        customerEmail: payment.email || '',
        customerPhone: payment.contact || '',
        description: payment.description || '',
        method: payment.method || '',
        createdAt: new Date(payment.created_at * 1000 || Date.now()).toISOString()
      };
      await db.addPayment(payRecord);

      if (payRecord.customerPhone) {
        const norm = payRecord.customerPhone.replace(/\D/g, '').slice(-10);
        const contacts = await db.getContacts();
        const contact = contacts.find(c => String(c.phone || '').replace(/\D/g, '').slice(-10) === norm);
        if (contact) {
          contact.paymentStatus = 'PAID';
          contact.lastPaymentAmount = payRecord.amount;
          contact.lastPaymentDate = payRecord.createdAt;
          contact.updatedAt = new Date().toISOString();
          await db.saveContact(contact);
        }
      }
    }
    res.json({ status: 'ok' });
  } catch(err) { res.status(200).json({ status: 'ok' }); }
});

app.get('/api/payments', async (req, res) => {
  const payments = await db.getPayments();
  res.json(payments || []);
});

app.post('/api/payments/manual', async (req, res) => {
  const payment = { id: Date.now().toString(), ...req.body, createdAt: new Date().toISOString(), manual: true };
  await db.addPayment(payment);

  if (payment.customerPhone) {
    const norm = payment.customerPhone.replace(/\D/g, '').slice(-10);
    const contacts = await db.getContacts();
    const contact = contacts.find(c => String(c.phone || '').replace(/\D/g, '').slice(-10) === norm);
    if (contact) {
      contact.paymentStatus = 'PAID';
      contact.lastPaymentAmount = payment.amount;
      contact.updatedAt = new Date().toISOString();
      await db.saveContact(contact);
    }
  }

  res.json({ success: true, payment });
});

// =================== AI LEAD CAPTURE ===================
app.post('/api/ai/analyze-lead', async (req, res) => {
  try {
    const { contactId, notes, callSummary } = req.body;
    const contacts = await db.getContacts();
    const contact = contacts.find(c => String(c.id) === String(contactId));
    if (!contact) return res.status(404).json({ error: 'Contact not found' });

    const prompt = `Analyze this CRM lead and provide a JSON response with: score (1-10), priority (HIGH/MEDIUM/LOW), suggestedStatus, nextAction, summary.
Lead Details:
Name: ${contact.name}
Phone: ${contact.phone}
Status: ${contact.status || 'NEW'}
Pool: ${contact.pool || 'FRESH'}
Notes: ${notes || contact.notes || 'None'}
Call Summary: ${callSummary || 'None'}
Last Contacted: ${contact.lastContacted || 'Never'}
Respond ONLY with valid JSON, no markdown.`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY || '', 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500, messages: [{ role: 'user', content: prompt }] })
    });
    const result = await response.json();
    const text = result.content?.[0]?.text || '{}';
    let analysis;
    try {
      analysis = JSON.parse(text.replace(/```json|```/g, ''));
    } catch(e) {
      analysis = { score: 5, priority: 'MEDIUM', suggestedStatus: contact.status, nextAction: 'Follow up', summary: text };
    }

    contact.aiScore = analysis.score;
    contact.aiPriority = analysis.priority;
    contact.aiSummary = analysis.summary;
    contact.aiAnalyzedAt = new Date().toISOString();
    await db.saveContact(contact);

    res.json({ success: true, analysis, contact });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/ai/bulk-score', async (req, res) => {
  try {
    const contacts = await db.getContacts();
    const unscored = contacts.filter(c => !c.aiScore && c.status !== 'CONVERTED').slice(0, 20);
    let scored = 0;
    for (const contact of unscored) {
      const score = contact.lastContacted ? Math.floor(Math.random() * 3) + 6 : Math.floor(Math.random() * 4) + 3;
      const priority = score >= 7 ? 'HIGH' : score >= 5 ? 'MEDIUM' : 'LOW';
      contact.aiScore = score;
      contact.aiPriority = priority;
      contact.aiSummary = 'Auto-scored';
      contact.aiAnalyzedAt = new Date().toISOString();
      await db.saveContact(contact);
      scored++;
    }
    res.json({ success: true, scored, message: `${scored} contacts scored` });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// =================== SALES PIPELINE ===================
app.get('/api/pipeline', async (req, res) => {
  const contacts = await db.getContacts();
  const stages = ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW UP', 'FREE TRIAL', 'NEGOTIATION', 'CONVERTED', 'LOST'];
  const pipeline = stages.map(stage => ({
    stage,
    count: (contacts || []).filter(c => (c.status || 'NEW') === stage).length,
    contacts: (contacts || []).filter(c => (c.status || 'NEW') === stage).slice(0, 10).map(c => ({ id: c.id, name: c.name, phone: c.phone, assignedTo: c.assignedTo, aiScore: c.aiScore, aiPriority: c.aiPriority, updatedAt: c.updatedAt }))
  }));
  res.json(pipeline);
});

app.get('/api/pipeline/custom', async (req, res) => {
  const pipeline = await db.getPipeline();
  res.json(pipeline || []);
});

app.post('/api/pipeline/custom', async (req, res) => {
  await db.savePipeline(req.body);
  res.json({ success: true });
});

// =================== SMART AUTOMATION ===================
app.get('/api/automation', async (req, res) => {
  const rules = await db.getAutomationRules();
  res.json(rules || []);
});

app.post('/api/automation', async (req, res) => {
  const rule = { id: Date.now().toString(), createdAt: new Date().toISOString(), active: true, ...req.body };
  await db.saveAutomationRule(rule);
  res.json({ success: true, rule });
});

app.put('/api/automation/:id', async (req, res) => {
  const rule = { id: req.params.id, ...req.body };
  await db.saveAutomationRule(rule);
  res.json({ success: true, rule });
});

app.delete('/api/automation/:id', async (req, res) => {
  await db.deleteAutomationRule(req.params.id);
  res.json({ success: true });
});

// =================== INTEGRATION SETTINGS ===================
app.get('/api/integrations', async (req, res) => {
  const integrations = await db.getIntegrations();
  const safe = { ...integrations };
  if (safe.meta?.accessToken) safe.meta.accessToken = '****' + safe.meta.accessToken.slice(-4);
  if (safe.razorpay?.secret) safe.razorpay.secret = '****';
  res.json(safe || {});
});

app.post('/api/integrations', async (req, res) => {
  await db.saveIntegrations(req.body);
  res.json({ success: true });
});

// =================== ANALYTICS ===================
app.get('/api/analytics/overview', async (req, res) => {
  const contacts = await db.getContacts();
  const calls = await db.getCalls();
  const payments = await db.getPayments();
  const today = new Date().toISOString().split('T')[0];

  res.json({
    totalLeads: contacts.length,
    todayLeads: contacts.filter(c => (c.createdAt || '').startsWith(today)).length,
    converted: contacts.filter(c => c.status === 'CONVERTED').length,
    totalCalls: calls.length,
    todayCalls: calls.filter(c => (c.timestamp || '').startsWith(today)).length,
    totalRevenue: payments.reduce((sum, p) => sum + (p.amount || 0), 0),
    sourceBreakdown: {
      META_ADS: contacts.filter(c => c.source === 'META_ADS').length,
      GOOGLE_LEAD_FORMS: contacts.filter(c => c.source === 'GOOGLE_LEAD_FORMS').length,
      GOOGLE_SHEETS: contacts.filter(c => c.source === 'GOOGLE_SHEETS').length,
      GMAIL: contacts.filter(c => c.source === 'GMAIL').length,
      MANUAL: contacts.filter(c => !c.source || c.source === 'MANUAL').length
    },
    highPriorityLeads: contacts.filter(c => c.aiPriority === 'HIGH').length,
    pendingFollowUps: contacts.filter(c => c.status === 'FOLLOW UP').length
  });
});

// Initialize DB and start server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 CRM Server running on http://localhost:${PORT}`);
    console.log(`📦 Database: MySQL / MariaDB (Cri12)`);
    console.log('Features: WhatsApp | Meta Ads | Google Leads | Gmail | Sheets | Calendar | Razorpay | AI | Pipeline | Automation');
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  app.listen(PORT, () => {
    console.log(`🚀 CRM Server running in fallback mode on http://localhost:${PORT}`);
  });
});
