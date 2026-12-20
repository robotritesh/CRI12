export const INITIAL_ROLES = [
  {
    id: 'admin',
    title: 'Admin',
    desc: 'Total system override',
    theme: 'admin',
    modules: ['LEADS', 'CLIENTS', 'CONTACTS', 'VOICE BOX', 'ADMIN CONTROL', 'SETTINGS', 'FOLLOW UPS', 'FREE TRIALS', 'SALES ORDERS', 'APPROVE SALES ORDERS', 'MIS', 'MAILBOX', 'SMS BOX', 'POLICIES', 'REPORTS', 'MISSED CALLS', 'LIVE CALL', 'MONITORING', 'BLACKLIST', 'LOGS', 'ALL USER LOGS', 'STATUS', 'ACCOUNT CREATE', 'ACCOUNT DETAILS', 'STATUS PROTOCOLS', 'MEMBER ACCESS', 'CREATE TEAM', 'ADMIN: USERS', 'ADMIN: TEAMS', 'ADMIN: ROLES', 'ADMIN: TERMINAL', 'ADMIN: SYSTEM', 'ADMIN: COMMS', 'ADMIN: LEADS', 'ADMIN: LOGS', 'HRM', 'ACTIVE TIME', 'SYSTEM BROADCASTS', 'SALES INTELLIGENCE', 'SIP TRUNK', 'CALLING EXTENSION', 'CUSTOM CRM']
  },
  {
    id: 'ba',
    title: 'Business Associate',
    desc: 'Sales and client interaction',
    theme: 'ba',
    modules: ['LEADS', 'CONTACTS', 'FOLLOW UPS', 'FREE TRIALS', 'SALES ORDERS', 'VOICE BOX', 'MISSED CALLS', 'MAILBOX', 'STATUS', 'BLACKLIST', 'LOGS', 'POLICIES', 'ACTIVE TIME']
  },
  {
    id: 'tl',
    title: 'Team Leader',
    desc: 'Supervision and oversight',
    theme: 'tl',
    modules: ['LEADS', 'CLIENTS', 'CONTACTS', 'VOICE BOX', 'FOLLOW UPS', 'FREE TRIALS', 'MAILBOX', 'STATUS', 'MISSED CALLS', 'LIVE CALL', 'LOGS', 'ACTIVE TIME', 'MONITORING']
  },
  {
    id: 'mgr',
    title: 'Manager',
    desc: 'Departmental management and strategy',
    theme: 'mgr',
    modules: ['LEADS', 'CLIENTS', 'CONTACTS', 'VOICE BOX', 'FOLLOW UPS', 'FREE TRIALS', 'SALES ORDERS', 'APPROVE SALES ORDERS', 'MIS', 'MAILBOX', 'REPORTS', 'MISSED CALLS', 'LIVE CALL', 'MONITORING', 'LOGS', 'ALL USER LOGS', 'ADMIN: LOGS', 'STATUS', 'BLACKLIST', 'POLICIES', 'ACTIVE TIME']
  },
  {
    id: 'hr',
    title: 'HR',
    desc: 'Human resources and recruitment',
    theme: 'hr',
    modules: ['MAILBOX', 'LOGS', 'ALL USER LOGS', 'ADMIN: LOGS', 'HRM', 'ACCOUNT CREATE', 'ACCOUNT DETAILS', 'STATUS PROTOCOLS', 'MEMBER ACCESS', 'CREATE TEAM', 'ADMIN: USERS', 'ADMIN: TEAMS', 'ADMIN: SYSTEM', 'ADMIN: ROLES', 'ADMIN: TERMINAL', 'ACTIVE TIME']
  }
];

export const MODULE_CATEGORIES = {
  'Core Operations': ['LEADS', 'CLIENTS', 'CONTACTS', 'FOLLOW UPS', 'FREE TRIALS', 'SALES ORDERS', 'APPROVE SALES ORDERS', 'STATUS', 'SALES INTELLIGENCE'],
  'Communications': ['VOICE BOX', 'MAILBOX', 'SMS BOX', 'MISSED CALLS', 'LIVE CALL', 'SYSTEM BROADCASTS'],
  'Administrative': ['ADMIN CONTROL', 'SETTINGS', 'ACCOUNT CREATE', 'ACCOUNT DETAILS', 'STATUS PROTOCOLS', 'MEMBER ACCESS', 'CREATE TEAM', 'MIS', 'REPORTS', 'MONITORING', 'HRM', 'ADMIN: USERS', 'ADMIN: TEAMS', 'ADMIN: ROLES', 'ADMIN: TERMINAL', 'ADMIN: SYSTEM', 'ADMIN: COMMS', 'ADMIN: LEADS', 'ADMIN: LOGS', 'SIP TRUNK', 'CALLING EXTENSION', 'CUSTOM CRM'],
  'System & Utility': ['BLACKLIST', 'LOGS', 'ALL USER LOGS', 'POLICIES', 'ACTIVE TIME']
};
