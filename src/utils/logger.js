class Logger {
  constructor() {
    this.apiUrl = '/api/system-logs';
  }

  async getLogs() {
    try {
      const res = await fetch(this.apiUrl + '?t=' + Date.now(), { cache: 'no-store' });
      const data = await res.json();
      return Array.isArray(data) ? data.map(log => ({
        ...log,
        actionType: log.action || log.actionType || '',
        timestamp: log.log_timestamp || log.timestamp || log.created_at || new Date().toISOString()
      })) : [];
    } catch (e) {
      console.error("Error reading logs:", e);
      return [];
    }
  }

  async log(actionType, user, details) {
    try {
      const newLog = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        timestamp: new Date().toISOString(),
        actionType,
        action: actionType, // For backend
        user: user || 'System',
        details
      };
      
      const res = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLog)
      });
      window.dispatchEvent(new Event('logsUpdated'));
      return res;
    } catch (e) {
      console.error("Failed to write log:", e);
    }
  }

  async clearLogs() {
    try {
      await fetch(this.apiUrl, { method: 'DELETE' });
    } catch (e) {
      console.error("Failed to clear logs:", e);
    }
  }
}

const systemLogger = new Logger();
export default systemLogger;
