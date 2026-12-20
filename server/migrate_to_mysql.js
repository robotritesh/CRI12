import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import db, { initDB, toDatetime, toDate } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const DATA_FILE = path.join(__dirname, 'data.json');

async function runMigration() {
  console.log('==============================================');
  console.log('🚀 CRI CRM: Full JSON to MySQL Migration Tool');
  console.log('==============================================');

  if (!fs.existsSync(DATA_FILE)) {
    console.error(`❌ Data file not found at: ${DATA_FILE}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    console.error(`❌ Failed to parse data.json: ${err.message}`);
    process.exit(1);
  }

  console.log(`📁 Loaded data.json:`);
  console.log(`   - Contacts: ${(data.contacts || []).length}`);
  console.log(`   - Users: ${(data.users || []).length}`);
  console.log(`   - Calls: ${(data.calls || []).length}`);
  console.log(`   - Teams: ${(data.teams || []).length}`);
  console.log(`   - Roles: ${(data.roles || []).length}`);
  console.log(`   - Chats: ${(data.chats || []).length}`);
  console.log(`   - Inbox: ${(data.inboxMessages || []).length}`);
  console.log(`   - System Logs: ${(data.systemLogs || []).length}`);
  console.log(`   - Policies: ${(data.policies || []).length}`);

  console.log('\n🔌 Connecting to MySQL...');
  const success = await initDB();
  if (!success) {
    console.error('❌ Could not connect to MySQL. Please check DB credentials in server/.env');
    process.exit(1);
  }

  console.log('📦 Starting entity migration to MySQL...\n');

  // 1. Users
  console.log('👤 Migrating users...');
  let uCount = 0;
  for (const u of (data.users || [])) {
    await db.saveUser(u);
    uCount++;
  }
  console.log(`✅ Users: ${uCount} processed.`);

  // 2. Contacts
  console.log('📇 Migrating contacts...');
  let cCount = 0;
  for (const c of (data.contacts || [])) {
    await db.saveContact(c);
    cCount++;
  }
  console.log(`✅ Contacts: ${cCount} processed.`);

  // 3. Calls
  console.log('📞 Migrating calls...');
  let callCount = 0;
  for (const c of (data.calls || [])) {
    await db.addCall(c);
    callCount++;
  }
  console.log(`✅ Calls: ${callCount} processed.`);

  // 4. Teams
  console.log('👥 Migrating teams...');
  let tCount = 0;
  for (const t of (data.teams || [])) {
    await db.saveTeam(t);
    tCount++;
  }
  console.log(`✅ Teams: ${tCount} processed.`);

  // 5. Roles
  console.log('🔑 Migrating roles...');
  if (data.roles && data.roles.length > 0) {
    await db.saveRoles(data.roles);
    console.log(`✅ Roles: ${data.roles.length} processed.`);
  }

  // 6. Chats
  console.log('💬 Migrating chats...');
  let chatCount = 0;
  for (const c of (data.chats || [])) {
    await db.addChat(c);
    chatCount++;
  }
  console.log(`✅ Chats: ${chatCount} processed.`);

  // 7. Inbox
  console.log('📬 Migrating inbox messages...');
  let inboxCount = 0;
  for (const m of (data.inboxMessages || [])) {
    await db.saveInboxMessage(m);
    inboxCount++;
  }
  console.log(`✅ Inbox: ${inboxCount} processed.`);

  // 8. Policies
  console.log('📜 Migrating policies...');
  let pCount = 0;
  for (const p of (data.policies || [])) {
    await db.savePolicy(p);
    pCount++;
  }
  console.log(`✅ Policies: ${pCount} processed.`);

  // 9. System Logs
  console.log('📋 Migrating system logs...');
  let lCount = 0;
  for (const l of (data.systemLogs || []).slice(0, 1000)) {
    await db.addLog(l);
    lCount++;
  }
  console.log(`✅ System logs: ${lCount} processed.`);

  // 10. Pool Limits
  if (data.poolLimits) {
    console.log('⚖️ Migrating pool limits...');
    for (const [poolName, lim] of Object.entries(data.poolLimits)) {
      await db.savePoolLimit(poolName, lim);
    }
    console.log('✅ Pool limits migrated.');
  }

  // 11. CRM Settings
  if (data.crmSettings) {
    console.log('⚙️ Migrating CRM settings...');
    await db.saveCrmSettings(data.crmSettings);
    console.log('✅ CRM settings migrated.');
  }

  // 12. Pipeline & Automation
  if (data.pipeline && data.pipeline.length > 0) {
    await db.savePipeline(data.pipeline);
  }
  if (data.automationRules && data.automationRules.length > 0) {
    for (const r of data.automationRules) {
      await db.saveAutomationRule(r);
    }
  }

  console.log('\n==============================================');
  console.log('🎉 Migration Completed Successfully!');
  console.log('==============================================');
  process.exit(0);
}

runMigration().catch(err => {
  console.error('Fatal error during migration:', err);
  process.exit(1);
});

