import React, { Component, useState, useCallback, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import SalesIntelligence from './pages/SalesIntelligence';
import Contacts from './pages/Contacts';
import Clients from './pages/Clients';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Policies from './pages/Policies';
import MISReports from './pages/MISReports';
import Monitoring from './pages/Monitoring';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import FollowUp from './pages/FollowUp';
import FreeTrial from './pages/FreeTrial';
import SalesOrder from './pages/SalesOrder';
import Logs from './pages/Logs';
import ChangePassword from './pages/ChangePassword';
import Status from './pages/Status';
import Blacklist from './pages/Blacklist';
import Recordings from './pages/Recordings';
import ControlTerminal from './pages/ControlTerminal';
import HRM from './pages/HRM';
import Inbox from './pages/Inbox';
import SMSBox from './pages/SMSBox';
import VoiceBox from './pages/VoiceBox';
import IncomingCall from './pages/IncomingCall';
import ActiveTime from './pages/ActiveTime';
import WhatsAppBox from './pages/WhatsAppBox';
import Integrations from './pages/Integrations';
import Pipeline from './pages/Pipeline';
import Automation from './pages/Automation';
import Payments from './pages/Payments';
import AILeads from './pages/AILeads';
import GmailLeads from './pages/GmailLeads';
import SheetsImport from './pages/SheetsImport';
import MonthlySecurityLock from './components/MonthlySecurityLock';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error caught by ErrorBoundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '48px 24px', textAlign: 'center', color: '#f87171', background: '#0f172a', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px' }}>⚠️ Something went wrong</h2>
          <p style={{ color: '#94a3b8', marginBottom: '24px', maxWidth: '500px' }}>
            An error occurred while displaying this page: {this.state.error?.message || 'Unknown error'}
          </p>
          <button 
            onClick={() => { this.setState({ hasError: false }); window.location.reload(); }}
            style={{ padding: '10px 24px', borderRadius: '8px', background: '#3b82f6', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const checkDesktopRestartOrSessionExpiry = () => {
  const isAuth = sessionStorage.getItem('auth') === 'true';
  if (!isAuth) return false;

  const hasSessionCookie = document.cookie.split(';').some(c => c.trim().startsWith('crm_active_session='));
  const lastActive = sessionStorage.getItem('last_active_time');
  const now = Date.now();
  const timeDiff = lastActive ? now - parseInt(lastActive, 10) : Infinity;

  const navEntries = performance.getEntriesByType && performance.getEntriesByType('navigation');
  const isReload = navEntries && navEntries[0] ? navEntries[0].type === 'reload' : false;

  // Auto logout if session cookie is missing or if system was offline/rebooted (time gap > 30s) and not a simple F5 reload
  if (!hasSessionCookie || (!isReload && timeDiff > 30000)) {
    console.warn("⚠️ Desktop restart or browser shutdown detected. Logging out CRM.");
    sessionStorage.removeItem('auth');
    sessionStorage.removeItem('loggedUser');
    sessionStorage.removeItem('last_active_time');
    sessionStorage.removeItem('sessionExpired');
    document.cookie = 'crm_active_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    return false;
  }
  return true;
};

function App() {
  useState(() => {
    const migrationRun = localStorage.getItem('systemRoles_migrated_v2');
    if (!migrationRun) {
      localStorage.removeItem('systemRoles');
      localStorage.setItem('systemRoles_migrated_v2', 'true');
    }
  });

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return checkDesktopRestartOrSessionExpiry();
  });
  const [loggedUser, setLoggedUser] = useState(() => {
    if (!checkDesktopRestartOrSessionExpiry()) return null;
    const userStr = sessionStorage.getItem('loggedUser');
    return userStr ? JSON.parse(userStr) : null;
  });

  const [monthlyLockState, setMonthlyLockState] = useState({
    checked: false,
    locked: false,
    currentMonth: '',
    unlockedMonth: null,
    networkError: false
  });

  const checkMonthlyLock = useCallback(async () => {
    const now = new Date();
    const localMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const isLocalDue = now.getDate() >= 7;

    try {
      const res = await fetch('/api/monthly-security/status', { cache: 'no-store' });
      if (!res.ok) throw new Error('Status check failed');
      const data = await res.json();
      setMonthlyLockState({
        checked: true,
        locked: Boolean(data.locked),
        currentMonth: data.currentMonth || localMonth,
        unlockedMonth: data.unlockedMonth || null,
        networkError: false
      });
    } catch {
      setMonthlyLockState(prev => {
        if (prev.checked && prev.unlockedMonth === localMonth && !prev.locked) {
          return prev;
        }
        return {
          checked: true,
          locked: isLocalDue,
          currentMonth: localMonth,
          unlockedMonth: prev.unlockedMonth,
          networkError: isLocalDue
        };
      });
    }
  }, []);

  useEffect(() => {
    checkMonthlyLock();
    const pollMs = monthlyLockState.locked ? 10000 : 30000;
    const interval = setInterval(checkMonthlyLock, pollMs);
    window.addEventListener('focus', checkMonthlyLock);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkMonthlyLock);
    };
  }, [checkMonthlyLock, monthlyLockState.locked]);

  useEffect(() => {
    const updateBranding = (settings) => {
      if (!settings) return;
      if (settings.companyName) {
        document.title = settings.companyName;
        const titleEl = document.getElementById('app-title');
        if (titleEl) titleEl.innerText = settings.companyName;
      }
      if (settings.logoImage) {
        const iconLinks = document.querySelectorAll("link[rel*='icon'], link[rel='apple-touch-icon']");
        iconLinks.forEach(link => {
          link.removeAttribute('type');
          link.href = settings.logoImage;
        });
      }
    };

    // Apply cached settings immediately
    try {
      const cached = localStorage.getItem('crmSettings');
      if (cached) updateBranding(JSON.parse(cached));
    } catch (e) {}

    // Fetch global CRM settings from backend so it works across all IP addresses
    fetch('/api/crm-settings')
      .then(res => res.ok ? res.json() : null)
      .then(settings => {
        if (settings && (settings.companyName || settings.logoImage)) {
          localStorage.setItem('crmSettings', JSON.stringify(settings));
          updateBranding(settings);
          window.dispatchEvent(new CustomEvent('crmSettingsUpdated', { detail: settings }));
        }
      })
      .catch(console.error);

    const handleSettingsUpdate = (e) => {
      if (e.detail) updateBranding(e.detail);
    };
    window.addEventListener('crmSettingsUpdated', handleSettingsUpdate);
    return () => window.removeEventListener('crmSettingsUpdated', handleSettingsUpdate);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    const updateSessionHeartbeat = () => {
      sessionStorage.setItem('last_active_time', Date.now().toString());
      if (!document.cookie.includes('crm_active_session=')) {
        document.cookie = "crm_active_session=1; path=/; SameSite=Lax";
      }
    };

    updateSessionHeartbeat();
    const interval = setInterval(updateSessionHeartbeat, 5000);

    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    activityEvents.forEach(evt => window.addEventListener(evt, updateSessionHeartbeat));

    return () => {
      clearInterval(interval);
      activityEvents.forEach(evt => window.removeEventListener(evt, updateSessionHeartbeat));
    };
  }, [isAuthenticated]);

  const handleLogin = (user) => {
    setIsAuthenticated(true);
    sessionStorage.setItem('auth', 'true');
    sessionStorage.setItem('last_active_time', Date.now().toString());
    sessionStorage.removeItem('sessionExpired');
    document.cookie = "crm_active_session=1; path=/; SameSite=Lax";
    setLoggedUser(user);
    if (user) sessionStorage.setItem('loggedUser', JSON.stringify(user));
  };

  const handleLogout = useCallback((options = {}) => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('auth');
    sessionStorage.removeItem('loggedUser');
    sessionStorage.removeItem('last_active_time');
    if (!options?.preserveSessionExpired) {
      sessionStorage.removeItem('sessionExpired');
    }
    document.cookie = 'crm_active_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    setLoggedUser(null);
  }, []);

  return (
    <ErrorBoundary>
      {!monthlyLockState.checked ? (
        <div className="min-h-screen flex items-center justify-center bg-[#151923] [data-theme=light]:bg-[#f1f5f9] text-slate-400 text-xs font-bold uppercase tracking-widest">
          Verifying CRM Security Status...
        </div>
      ) : monthlyLockState.locked ? (
        <MonthlySecurityLock
          currentMonth={monthlyLockState.currentMonth}
          loggedUser={loggedUser}
          networkError={monthlyLockState.networkError}
          onRetryStatus={checkMonthlyLock}
          onUnlocked={(data) =>
            setMonthlyLockState({
              checked: true,
              locked: false,
              currentMonth: data?.currentMonth || monthlyLockState.currentMonth,
              unlockedMonth: data?.unlockedMonth || data?.currentMonth || monthlyLockState.currentMonth,
              networkError: false
            })
          }
        />
      ) : (
        <Router>
        <Routes>
          <Route path="/login" element={
            !isAuthenticated ? <Login onLogin={handleLogin} /> : <Navigate to="/" />
          } />
          <Route path="/" element={
            isAuthenticated ? <Layout onLogout={handleLogout} loggedUser={loggedUser} setLoggedUser={setLoggedUser} /> : <Navigate to="/login" />
          }>
            <Route index element={<Dashboard />} />
            <Route path="contacts" element={<Contacts />} />
            <Route path="clients" element={<Clients />} />
            <Route path="users" element={<Users />} />
            <Route path="followup" element={<FollowUp />} />
            <Route path="freetrial" element={<FreeTrial />} />
            <Route path="salesorder" element={<SalesOrder />} />
            <Route path="policies" element={<Policies />} />
            <Route path="active-time" element={<ActiveTime />} />
            <Route path="mis-reports" element={<MISReports />} />
            <Route path="monitoring" element={<Monitoring />} />
            <Route path="live-call" element={<Monitoring />} />
            <Route path="reports" element={<Reports />} />
            <Route path="profile" element={<Profile />} />
            <Route path="status" element={<Status />} />
            <Route path="logs" element={<Logs />} />
            <Route path="settings" element={<Settings />} />
            <Route path="blacklist" element={<Blacklist />} />
            <Route path="recordings" element={<Recordings />} />
            <Route path="control-terminal" element={<ControlTerminal />} />
            <Route path="hrm" element={<HRM />} />
            <Route path="change-password" element={<ChangePassword />} />
            <Route path="inbox" element={<Inbox />} />
            <Route path="sms-box" element={<SMSBox />} />
            <Route path="voice-box" element={<VoiceBox />} />
            <Route path="incoming-call" element={<IncomingCall />} />
            <Route path="whatsapp-box" element={<WhatsAppBox />} />
            <Route path="integrations" element={<Integrations />} />
            <Route path="pipeline" element={<Pipeline />} />
            <Route path="sales-intelligence" element={<SalesIntelligence />} />
            <Route path="automation" element={<Automation />} />
            <Route path="payments" element={<Payments />} />
            <Route path="ai-leads" element={<AILeads />} />
            <Route path="gmail-leads" element={<GmailLeads />} />
            <Route path="sheets-import" element={<SheetsImport />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
      )}
    </ErrorBoundary>
  );
}

export default App;
