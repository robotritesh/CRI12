import { Bell, Search, Sun, Moon, Mail, MessageSquare, ChevronDown, Menu, LogOut, User, Shield, X, Radio, ChevronLeft, Paperclip, Send, ShoppingCart, Clock, Activity, UserPlus, Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Delete, Terminal, Settings, Brain } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import systemLogger from '../utils/logger';
import sipService from '../services/sipService';
import './Navbar.css';

const numpadDigits = ['1','2','3','4','5','6','7','8','9','*','0','#'];

const KeypadIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
    <circle cx="5" cy="6" r="2.2" />
    <circle cx="12" cy="6" r="2.2" />
    <circle cx="19" cy="6" r="2.2" />
    <circle cx="5" cy="12" r="2.2" />
    <circle cx="12" cy="12" r="2.2" />
    <circle cx="19" cy="12" r="2.2" />
    <circle cx="12" cy="18" r="2.2" />
  </svg>
);

const groupLogsByDate = (logs) => {
  const groups = {};
  const todayStr = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  logs.forEach(call => {
    if (!call || !call.timestamp) return;
    const callDate = new Date(call.timestamp);
    const dateStr = callDate.toDateString();
    let headerLabel = '';
    if (dateStr === todayStr) {
      headerLabel = 'TODAY';
    } else if (dateStr === yesterdayStr) {
      headerLabel = 'YESTERDAY';
    } else {
      headerLabel = callDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
    }
    if (!groups[headerLabel]) {
      groups[headerLabel] = [];
    }
    groups[headerLabel].push(call);
  });
  return groups;
};

const Navbar = ({ onLogout, loggedUser, toggleSidebar, globalSearchTerm, setGlobalSearchTerm }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const userName = (loggedUser?.username || 'Admin').toUpperCase();
  const userRole = (loggedUser?.status || 'Admin').toUpperCase();
  const isAdmin = loggedUser && loggedUser.status && loggedUser.status.toUpperCase() === 'ADMIN';
  const initial = userName.charAt(0);

  const isAllowedNotification = (notif) => {
    if (!notif) return false;
    const msg = (notif.message || '').toLowerCase();
    const type = (notif.type || '').toLowerCase();
    const isMail = type === 'mail' || msg.includes('new mail') || msg.includes('email');
    const isMessage = type === 'chat' || type === 'system' || type === 'whatsapp' || 
                      msg.includes('new message') || msg.includes('broadcast') || msg.includes('whatsapp') || msg.includes('chat');
    const isSalesOrder = type === 'sales_order' || msg.includes('sales order');
    return isMail || isMessage || isSalesOrder;
  };

  const [isLightMode, setIsLightMode] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem(`crmNotifs_${userName}`);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(isAllowedNotification) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(`crmNotifs_${userName}`, JSON.stringify(notifications));
  }, [notifications, userName]);
  const [isCommHubOpen, setIsCommHubOpen] = useState(false);
  const [commUsers, setCommUsers] = useState([]);
  const [commSearch, setCommSearch] = useState('');
  const [activeChatUser, setActiveChatUser] = useState(null);
  const [chatMessage, setChatMessage] = useState('');
  const [appChats, setAppChats] = useState([]);
  const [onlineUsersList, setOnlineUsersList] = useState([]);
  const [systemRoles, setSystemRoles] = useState([]);
  const [unreadMailCount, setUnreadMailCount] = useState(0);

  useEffect(() => {
    if (location.pathname === '/inbox') {
      setUnreadMailCount(0);
    }
  }, [location.pathname]);

  // ===== DIALER STATE =====
  const [showDialerPanel, setShowDialerPanel] = useState(false);
  const [dialNumber, setDialNumber] = useState('');
  const [sipStatus, setSipStatus] = useState('Connecting...');
  const [recentCallLogs, setRecentCallLogs] = useState([]);
  const [showRecentCalls, setShowRecentCalls] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);
  const dialerPanelRef = useRef(null);

  // SIP status polling
  useEffect(() => {
    const check = () => setSipStatus(sipService.registered ? 'Registered' : (sipService.registrationState || 'Connecting...'));
    check();
    const interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, []);

  // Load recent calls when dialer opens
  useEffect(() => {
    if (!showDialerPanel) return;
    const fetchLogs = async () => {
      try {
        const rawLogs = await systemLogger.getLogs();
        const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
        const currentUser = userStr ? JSON.parse(userStr) : null;
        
        // Collect all possible identifiers for the active user (case-insensitive)
        const myIdentifiers = currentUser ? [
          currentUser.username,
          currentUser.name,
          currentUser.number,
          currentUser.extension,
          currentUser.id
        ].filter(Boolean).map(id => String(id).toLowerCase()) : [];

        const logs = rawLogs.filter(log => {
          if (!log) return false;
          const act = (log.actionType || '').toUpperCase();
          const det = (log.details || '').toLowerCase();
          const isCallLog = act.startsWith('CALL') || det.includes('call');
          if (!isCallLog) return false;

          // Strictly require logged-in user match
          if (myIdentifiers.length === 0) return false;

          const logUser = String(log.user || '').toLowerCase();
          return myIdentifiers.some(id => id === logUser || logUser.includes(id));
        });

        logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        setRecentCallLogs(logs.slice(0, 50));
      } catch(e) {}
    };
    fetchLogs();
    window.addEventListener('logsUpdated', fetchLogs);
    return () => window.removeEventListener('logsUpdated', fetchLogs);
  }, [showDialerPanel]);

  // Close dialer on outside click
  useEffect(() => {
    if (!showDialerPanel) return;
    const handler = (e) => {
      if (dialerPanelRef.current && !dialerPanelRef.current.contains(e.target)) setShowDialerPanel(false);
    };
    setTimeout(() => document.addEventListener('mousedown', handler), 0);
    return () => document.removeEventListener('mousedown', handler);
  }, [showDialerPanel]);

  const isRegistered = sipStatus === 'Registered';
  const extNumber = loggedUser?.extension || '';

  const handleDialCall = async () => {
    if (dialNumber.length < 2) return;
    if (isRegistered) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        stream.getTracks().forEach(t => t.stop());
      } catch(e) { alert(`Microphone blocked: ${e.message}`); return; }
    }
    try { await sipService.dial(dialNumber); setShowDialerPanel(false); }
    catch(e) { alert(`Call Error: ${e.message}`); }
  };

  // Physical Keyboard listener for Dialer Panel
  useEffect(() => {
    if (!showDialerPanel) return;

    const handleKeyDown = (e) => {
      // Don't capture keyboard shortcuts if the user is typing in a text input or textarea
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
        return;
      }

      const key = e.key;

      if (/^[0-9]$/.test(key)) {
        setDialNumber(prev => (prev.length < 16 ? prev + key : prev));
        e.preventDefault();
      } else if (key === '*' || key === '#' || key === '+') {
        setDialNumber(prev => (prev.length < 16 ? prev + key : prev));
        e.preventDefault();
      } else if (key === 'Backspace') {
        setDialNumber(prev => prev.slice(0, -1));
        e.preventDefault();
      } else if (key === 'Escape') {
        setShowDialerPanel(false);
        e.preventDefault();
      } else if (key === 'Enter') {
        if (dialNumber.length >= 2) {
          handleDialCall();
        }
        e.preventDefault();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showDialerPanel, dialNumber, isRegistered]);

  const getCallIcon = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) {
      return <PhoneMissed size={13} style={{ color: '#ef4444' }} />;
    }
    if (act === 'CALL_INCOMING' || det.includes('incoming')) {
      return <PhoneIncoming size={13} style={{ color: '#3b82f6' }} />;
    }
    return <PhoneOutgoing size={13} style={{ color: '#22c55e' }} />;
  };
  const getCallColor = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) return '#ef4444';
    if (act === 'CALL_INCOMING' || det.includes('incoming')) return '#3b82f6';
    return '#22c55e';
  };
  const getCallLabel = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) return 'Missed';
    if (act === 'CALL_INCOMING' || det.includes('incoming')) return 'Incoming';
    return 'Outgoing';
  };
  // ===== END DIALER =====

  useEffect(() => {
    const loadRoles = () => {
      fetch('/api/roles').then(res => res.json()).then(data => { if (Array.isArray(data)) setSystemRoles(data); }).catch(() => {});
    };
    loadRoles();
    window.addEventListener('systemRolesUpdated', loadRoles);
    return () => window.removeEventListener('systemRolesUpdated', loadRoles);
  }, []);

  const matchedUserRole = loggedUser ? (loggedUser.role || loggedUser.status) : null;
  const roleData = systemRoles.find(r => {
    if (!r.title || !matchedUserRole) return false;
    const titleNorm = r.title.trim().toLowerCase();
    const idNorm = (r.id || '').trim().toLowerCase();
    const userRoleNorm = matchedUserRole.trim().toLowerCase();
    return titleNorm === userRoleNorm || idNorm === userRoleNorm || userRoleNorm.startsWith(titleNorm) || titleNorm.startsWith(userRoleNorm);
  }) || {};
  const userModules = roleData.modules || [];
  const hasModule = (moduleName) => { if (isAdmin) return true; return userModules.some(m => m.trim().toUpperCase() === moduleName.trim().toUpperCase()); };

  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [globalContacts, setGlobalContacts] = useState([]);
  const searchContainerRef = useRef(null);

  useEffect(() => {
    if (isSearchFocused && globalContacts.length === 0) {
      fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()).then(data => { if (Array.isArray(data)) setGlobalContacts(data); }).catch(() => {});
    }
  }, [isSearchFocused]);

  useEffect(() => {
    const handleClickOutside = (event) => { if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) setIsSearchFocused(false); };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSendMessage = () => {
    if (!chatMessage.trim() || !activeChatUser) return;
    const newMsg = { id: Date.now().toString(), senderId: loggedUser?.username || 'Admin', senderName: loggedUser?.username || 'Admin', receiverId: activeChatUser.username, receiverName: activeChatUser.username, text: chatMessage.trim(), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    setAppChats(prev => [...prev, newMsg]);
    fetch('/api/chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newMsg) }).catch(console.error);
    setChatMessage('');
  };

  const fileInputRef = useRef(null);
  const chatInputRef = useRef(null);

  useEffect(() => { if (isCommHubOpen && activeChatUser && chatInputRef.current) setTimeout(() => chatInputRef.current.focus(), 50); }, [isCommHubOpen, activeChatUser]);

  const handleAttachment = async (e) => {
    const file = e.target.files[0];
    if (!file || !activeChatUser) return;
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      const fileUrl = data.file?.url || `/api/uploads/${file.name}`;
      const newMsg = { 
        id: Date.now().toString(), 
        senderId: loggedUser?.username || 'Admin', 
        senderName: loggedUser?.username || 'Admin', 
        receiverId: activeChatUser.username, 
        receiverName: activeChatUser.username, 
        text: `📎 Attachment: ${file.name}`, 
        fileUrl: fileUrl,
        fileName: file.name,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      };
      setAppChats(prev => [...prev, newMsg]);
      fetch('/api/chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newMsg) }).catch(console.error);
    } catch (err) {
      console.error('Chat attachment upload failed:', err);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const dropdownRef = useRef(null);
  const notificationRef = useRef(null);
  const commHubRef = useRef(null);
  const lastChatsLengthRef = useRef(0);
  const isFirstFetchRef = useRef(true);
  const lastInboxLengthRef = useRef(0);

  useEffect(() => {
    if (isCommHubOpen && commUsers.length === 0) {
      fetch('/api/users?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()).then(data => { if (Array.isArray(data)) setCommUsers(data); }).catch(() => {});
    }
  }, [isCommHubOpen]);

  useEffect(() => {
    let interval;
    if (loggedUser?.username) {
      const ping = () => { fetch('/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: loggedUser.username }) }).then(res => res.json()).then(data => setOnlineUsersList(data.online || [])).catch(() => {}); };
      const fetchChats = () => { fetch('/api/chats?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()).then(data => { 
        if (Array.isArray(data)) { 
          const notifiedKey = `notifiedChats_${loggedUser.username}`;
          const notified = JSON.parse(localStorage.getItem(notifiedKey) || '[]');
          let updated = false;
          
          data.forEach(msg => {
            if (notified.includes(String(msg.id))) return;
            if (msg.receiverId === 'SYSTEM BROADCASTS' && msg.senderId !== (loggedUser?.username || 'Admin')) { 
              window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `📢 BROADCAST: "${msg.text}"`, time: Date.now(), type: 'system' } })); 
              notified.push(String(msg.id));
              updated = true;
            } else if (msg.receiverId === (loggedUser?.username || 'Admin') && msg.senderId !== (loggedUser?.username || 'Admin')) { 
              window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `💬 New message from ${msg.senderName}: "${msg.text}"`, time: Date.now(), type: 'chat' } })); 
              notified.push(String(msg.id));
              updated = true;
            } 
          });
          
          if (updated) localStorage.setItem(notifiedKey, JSON.stringify(notified));
          setAppChats(data); 
        } 
      }).catch(() => {}); };
      ping(); fetchChats();
      interval = setInterval(() => { ping(); fetchChats(); }, 3000);
    }
    return () => clearInterval(interval);
  }, [loggedUser]);

  useEffect(() => {
    if (!loggedUser) return;
    const myUsername = loggedUser.username || loggedUser.number || '';
    const waNotifiedKey = `waNotified_${myUsername}`;
    const checkWAMessages = () => {
      fetch(`/api/whatsapp/conversations?t=${Date.now()}&agentUsername=${encodeURIComponent(myUsername)}&isAdmin=${isAdmin}`, { cache: 'no-store' }).then(res => res.json()).then(convs => {
        if (!Array.isArray(convs)) return;
        const notified = JSON.parse(localStorage.getItem(waNotifiedKey) || '[]');
        let updated = false;
        convs.forEach(conv => { (conv.messages || []).forEach(msg => { if (msg.direction === 'inbound' && !msg.read && !notified.includes(msg.id)) { window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `💬 WhatsApp from ${conv.crmContactName || conv.profileName || conv.contactNumber}: "${(msg.text || '').substring(0, 40)}"`, time: Date.now(), type: 'whatsapp' } })); notified.push(msg.id); updated = true; } }); });
        if (updated) localStorage.setItem(waNotifiedKey, JSON.stringify(notified));
      }).catch(() => {});
    };
    checkWAMessages();
    const interval = setInterval(checkWAMessages, 5000);
    return () => clearInterval(interval);
  }, [loggedUser]);



  useEffect(() => {
    if (!loggedUser) return;
    const myUsername = (loggedUser.username || 'Admin').toUpperCase();
    const myName = (loggedUser.name || '').toUpperCase();
    const myNumber = (loggedUser.number || loggedUser.id || '').toString().toUpperCase();
    const myRoleTag = `ROLE:${(loggedUser.status || loggedUser.role || '').trim().toUpperCase()}`;
    const isAdminUser = loggedUser.status?.toUpperCase() === 'ADMIN' || myUsername === 'ADMIN';

    const checkUpdates = () => {
      // Check Sales Orders is handled in Layout.jsx (pending approval checks)

      // Check Policies
      fetch('/api/policies?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()).then(data => {
        if (!Array.isArray(data)) return;
        const polKey = `notifiedPol_${myUsername}`;
        const notifiedPol = JSON.parse(localStorage.getItem(polKey) || '[]');
        let updatedPol = false;

        data.forEach(p => {
          if (notifiedPol.includes(String(p.id))) return;
          window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `📄 New Policy added: ${p.title || 'Untitled'}`, time: Date.now(), type: 'info' } }));
          notifiedPol.push(String(p.id));
          updatedPol = true;
        });
        if (updatedPol) localStorage.setItem(polKey, JSON.stringify(notifiedPol));
      }).catch(() => {});

      // Check Inbox Messages
      fetch('/api/inbox?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()).then(data => {
        if (!Array.isArray(data)) return;
        const inboxKey = `notifiedInbox_${myUsername}`;
        const notifiedInbox = JSON.parse(localStorage.getItem(inboxKey) || '[]');
        let updatedInbox = false;
        let unread = 0;

        data.forEach(m => {
          if (m.status === 'draft' || m.status === 'trash') return;

          const senderUpper = (m.sender || '').trim().toUpperCase();
          const isSender = (myUsername && senderUpper === myUsername) ||
                           (myName && senderUpper === myName) ||
                           (myNumber && senderUpper === myNumber);

          const toRaw = m.to || m.recipient || '';
          const ccRaw = m.cc || '';
          const targets = [...toRaw.split(','), ...ccRaw.split(',')].map(s => s.trim().toUpperCase()).filter(Boolean);

          const isRecipient = targets.some(target => {
            if (target === 'ALL' || target === 'ROLE:ALL') return true;
            if (isAdminUser && (target === 'ADMIN' || target === 'ROLE:ADMIN')) return true;
            if (myUsername && target === myUsername) return true;
            if (myName && target === myName) return true;
            if (myNumber && target === myNumber) return true;
            if (myRoleTag && target === myRoleTag) return true;
            return false;
          });

          if (isRecipient && !isSender) {
            if (!m.isRead) unread++;

            const mIdStr = String(m.id);
            if (!notifiedInbox.includes(mIdStr)) {
              window.dispatchEvent(new CustomEvent('crm-notification', {
                detail: {
                  message: `✉️ New mail from ${m.sender || 'Unknown'}: "${m.subject || 'No Subject'}"`,
                  time: Date.now(),
                  type: 'inbox',
                  mailId: m.id
                }
              }));
              notifiedInbox.push(mIdStr);
              updatedInbox = true;
            }
          }
        });

        if (location.pathname === '/inbox') {
          setUnreadMailCount(0);
        } else {
          setUnreadMailCount(unread);
        }
        if (updatedInbox) localStorage.setItem(inboxKey, JSON.stringify(notifiedInbox));
      }).catch(() => {});
    };

    checkUpdates();
    const interval = setInterval(checkUpdates, 4000); // Check every 4 seconds
    window.addEventListener('inboxMessagesUpdated', checkUpdates);
    return () => {
      clearInterval(interval);
      window.removeEventListener('inboxMessagesUpdated', checkUpdates);
    };
  }, [loggedUser, location.pathname]);



  useEffect(() => {
    const handleNotify = (e) => {
      const newNotif = e.detail;
      if (!newNotif || !isAllowedNotification(newNotif)) return;
      setNotifications(prev => [newNotif, ...prev.filter(isAllowedNotification)].slice(0, 10));
    };
    window.addEventListener('crm-notification', handleNotify);
    const handleStorageChange = (e) => { if (e.key === 'appChats') { try { setAppChats(JSON.parse(e.newValue || '[]')); } catch {} } };
    window.addEventListener('storage', handleStorageChange);
    const savedTheme = localStorage.getItem('crm-theme');
    if (savedTheme === 'light') { 
      setIsLightMode(true); 
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      setIsLightMode(false);
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsDropdownOpen(false);
      if (notificationRef.current && !notificationRef.current.contains(event.target)) setIsNotificationOpen(false);
      if (commHubRef.current && !commHubRef.current.contains(event.target) && !event.target.closest('.comm-hub-trigger')) setIsCommHubOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => { document.removeEventListener('mousedown', handleClickOutside); window.removeEventListener('crm-notification', handleNotify); window.removeEventListener('storage', handleStorageChange); };
  }, []);

  const toggleTheme = () => {
    if (isLightMode) { 
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('crm-theme', 'dark'); 
      setIsLightMode(false); 
    } else { 
      document.documentElement.setAttribute('data-theme', 'light'); 
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('crm-theme', 'light'); 
      setIsLightMode(true); 
    }
  };

  const handleLogoutClick = async () => {
    try { await systemLogger.log('LOGOUT', loggedUser?.username || 'User', 'User manually logged out'); } catch(e) {}
    setIsDropdownOpen(false);
    sessionStorage.removeItem('sessionExpired');
    onLogout();
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button className="icon-btn-rect" onClick={toggleSidebar} title="Toggle Sidebar"><Menu size={20} /></button>
        <div className="search-container" ref={searchContainerRef}>
          <Search size={20} className="search-icon" />
          <input type="text" placeholder="Search contacts, deals..." className="search-input" value={globalSearchTerm || ''} onChange={(e) => setGlobalSearchTerm(e.target.value)} onFocus={() => setIsSearchFocused(true)} onKeyDown={(e) => { if (e.key === 'Enter') { setIsSearchFocused(false); } }} />
          {globalSearchTerm && (<button onClick={() => { setGlobalSearchTerm(''); setIsSearchFocused(false); }} style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex' }}><X size={16} /></button>)}
          {isSearchFocused && globalSearchTerm && globalSearchTerm.length > 0 && (
            <div className="search-results-container">
              {(() => {
                const q = globalSearchTerm.trim().toLowerCase();
                const results = globalContacts.filter(c => (c.name && c.name.toLowerCase().includes(q)) || (c.phone && c.phone.toLowerCase().includes(q))).slice(0, 5);
                if (results.length === 0) {
                  const isNumber = /^\+?[0-9\s-]{4,}$/.test(globalSearchTerm.trim());
                  const prefillPhone = isNumber ? globalSearchTerm.trim() : '';
                  const prefillName = isNumber ? 'New Lead' : globalSearchTerm.trim();
                  return (
                    <div className="no-results-card">
                      <div className="no-results-title">No matching contact found in CRM</div>
                      <div className="no-results-subtitle">Create a new entry with this query:</div>
                      <div style={{ color: 'var(--accent-color)', fontWeight: 'bold', fontSize: '0.9rem', marginBottom: '4px' }}>{isNumber ? `Phone: ${globalSearchTerm}` : `Name: ${globalSearchTerm}`}</div>
                      <div className="no-results-actions">
                        <button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/contacts', { state: { upgradeContact: { name: prefillName, phone: prefillPhone } } }); }}><UserPlus size={14} /> + Lead</button>
                        <button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/followup', { state: { upgradeContact: { name: prefillName, phone: prefillPhone }, targetStatus: 'FOLLOW UP' } }); }}><Clock size={14} /> + Follow Up</button>
                        <button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/freetrial', { state: { upgradeContact: { name: prefillName, phone: prefillPhone }, targetStatus: 'FREE TRIAL' } }); }}><Activity size={14} /> + Free Trial</button>
                        <button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/salesorder', { state: { upgradeContact: { name: prefillName, phone: prefillPhone } } }); }}><ShoppingCart size={14} /> + Sales Order</button>
                      </div>
                    </div>
                  );
                }
                const getStatusDetails = (status) => { const s = (status || '').toUpperCase(); if (s.includes('SALES ORDER')) return { label: 'Sales Order', class: 'sales-order' }; if (s.includes('FREE TRIAL')) return { label: 'Free Trial', class: 'free-trial' }; if (s.includes('FOLLOW UP')) return { label: 'Follow Up', class: 'follow-up' }; if (s.includes('EXPIRED')) return { label: 'Expired', class: 'expired' }; return { label: status || 'New', class: 'new' }; };
                return results.map(contact => {
                  const statusDetail = getStatusDetails(contact.status);
                  const isSalesOrder = (contact.status || '').toUpperCase() === 'SALES ORDER' && (contact.approvalStatus || 'PENDING').toUpperCase() === 'PENDING';
                  const isFollowUp = ['FOLLOW UP', 'FOLLOW UP EXPIRED'].includes((contact.status || '').toUpperCase());
                  const isFreeTrial = ['FREE TRIAL', 'FREE TRIAL EXPIRED'].includes((contact.status || '').toUpperCase());
                  const isAllotted = !!contact.assignedTo && contact.assignedTo.toUpperCase() !== 'UNASSIGNED';
                  const isMyContact = isAllotted && contact.assignedTo.toUpperCase() === userName;
                  const canEdit = isAdmin || !isAllotted || isMyContact;
                  return (
                    <div key={contact.id} className="search-result-card">
                      <div className="search-result-header" onClick={() => { if (canEdit) { setIsSearchFocused(false); navigate('/contacts', { state: { editContact: contact } }); } }} style={{ cursor: canEdit ? 'pointer' : 'default' }}>
                        <div className="search-result-info">
                          <span className="search-result-name">{contact.name}</span>
                          {isAdmin && isAllotted && (<span className="search-result-allotment">Allotted to: <span style={{ color: 'var(--accent-color)', fontWeight: 'bold' }}>{contact.assignedTo}</span></span>)}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                          <span className={`status-badge ${statusDetail.class}`}>{statusDetail.label}</span>
                          <span className="search-result-phone">{contact.phone}</span>
                        </div>
                      </div>
                      {canEdit && (
                        <div className="search-result-actions">
                          {isSalesOrder ? (<button className="search-action-btn active-status" onClick={() => { setIsSearchFocused(false); navigate('/salesorder'); }}><ShoppingCart size={12} /> Active Order</button>) : (<button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/salesorder', { state: { upgradeContact: contact } }); }}><ShoppingCart size={12} /> + Sales Order</button>)}
                          {isFollowUp ? (<button className="search-action-btn active-status" onClick={() => { setIsSearchFocused(false); navigate('/followup'); }}><Clock size={12} /> Active FollowUp</button>) : (<button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/followup', { state: { upgradeContact: contact, targetStatus: 'FOLLOW UP' } }); }}><Clock size={12} /> + Follow Up</button>)}
                          {isFreeTrial ? (<button className="search-action-btn active-status" onClick={() => { setIsSearchFocused(false); navigate('/freetrial'); }}><Activity size={12} /> Active Trial</button>) : (<button className="search-action-btn" onClick={() => { setIsSearchFocused(false); navigate('/freetrial', { state: { upgradeContact: contact, targetStatus: 'FREE TRIAL' } }); }}><Activity size={12} /> + Free Trial</button>)}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      </div>

      <div className="navbar-actions">
        {sessionStorage.getItem('adminSession') && (
          <button className="return-admin-btn" onClick={() => { sessionStorage.setItem('loggedUser', sessionStorage.getItem('adminSession')); sessionStorage.removeItem('adminSession'); window.location.href = '/control-terminal'; }}>
            <Shield size={16} />RETURN TO ADMIN ACCOUNT
          </button>
        )}
        <div className="icon-group">

          {/* ===== PHONE DIALER BUTTON (theme toggle se pehle) ===== */}
          <div style={{ position: 'relative' }} ref={dialerPanelRef}>
            <button
              className="icon-btn-rect"
              onClick={() => setShowDialerPanel(prev => !prev)}
              title={`Dialer - ${isRegistered ? 'Registered' : 'Not Registered'}${extNumber ? ` (EXT: ${extNumber})` : ''}`}
              style={{ position: 'relative' }}
            >
              <Phone size={20} />
              {/* Green/Red dot */}
              <span style={{ position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: '50%', background: isRegistered ? '#22c55e' : '#ef4444', border: '2px solid var(--bg-color)', boxShadow: isRegistered ? '0 0 6px #22c55e99' : '0 0 6px #ef444499' }} />
            </button>

            {/* Dialer Dropdown Panel */}
            {showDialerPanel && (
              <div className="nav-dialer-dropdown">
                {/* Header */}
                <div className="dialer-header">
                  <div className="dialer-status-group">
                    <span className="dialer-status-dot" style={{ background: isRegistered ? '#22c55e' : '#ef4444', color: isRegistered ? '#22c55e' : '#ef4444' }} />
                    {extNumber && <span className="dialer-ext-pill">EXT: {extNumber}</span>}
                    <span className="dialer-status-text" style={{ color: isRegistered ? '#22c55e' : '#ef4444' }}>
                      {isRegistered ? 'REGISTERED' : sipStatus.toUpperCase()}
                    </span>
                    <button 
                      onClick={() => {
                        setShowRecentCalls(prev => {
                          const next = !prev;
                          if (next) setShowKeypad(false);
                          return next;
                        });
                      }}
                      className={`dialer-menu-btn ${showRecentCalls ? 'active' : ''}`}
                      title="Recent Calls"
                    >
                      <Menu size={14} />
                    </button>
                    <button 
                      onClick={() => {
                        setShowKeypad(prev => {
                          const next = !prev;
                          if (next) setShowRecentCalls(false);
                          return next;
                        });
                      }}
                      className={`dialer-menu-btn ${showKeypad ? 'active' : ''}`}
                      title="Number Keypad"
                    >
                      <KeypadIcon size={14} />
                    </button>
                  </div>
                  <button onClick={() => setShowDialerPanel(false)} className="dialer-close-btn">
                    <X size={16} />
                  </button>
                </div>

                {/* Number Display */}
                <div className="dialer-display">
                  <input
                    type="text"
                    className="dialer-display-input"
                    value={dialNumber}
                    placeholder="Enter Number"
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9*#+]/g, '').slice(0, 16);
                      setDialNumber(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (dialNumber.length >= 2) {
                          handleDialCall();
                        }
                        e.preventDefault();
                      } else if (e.key === 'Escape') {
                        setShowDialerPanel(false);
                        e.preventDefault();
                      }
                    }}
                    autoFocus
                  />
                  <button onClick={() => setDialNumber(prev => prev.slice(0,-1))} disabled={!dialNumber} className="dialer-backspace-btn">
                    <Delete size={18} />
                  </button>
                </div>

                {/* Call Button */}
                <div className="dialer-action-area">
                  <button onClick={handleDialCall} disabled={dialNumber.length < 2} className="dialer-call-btn">
                    <Phone size={18} /> Call
                  </button>
                </div>

                {/* Keypad Numpad */}
                {showKeypad && (
                  <div className="dialer-numpad">
                    {numpadDigits.map(digit => (
                      <button
                        key={digit}
                        className="dialer-numpad-btn"
                        onClick={() => {
                          if (dialNumber.length < 15) {
                            setDialNumber(prev => prev + digit);
                          }
                        }}
                      >
                        {digit}
                      </button>
                    ))}
                  </div>
                )}

                {/* Recent Calls */}
                {showRecentCalls && (
                  <div className="dialer-recents-section">
                    {recentCallLogs.length === 0 ? (
                      <div className="dialer-recents-empty">No recent calls</div>
                    ) : (
                      Object.entries(groupLogsByDate(recentCallLogs)).map(([dateLabel, calls]) => (
                        <div key={dateLabel} className="dialer-day-group" style={{ marginBottom: 10 }}>
                          <div className="dialer-recents-label" style={{ fontSize: 11, fontWeight: 800, color: '#a78bfa', letterSpacing: 1, padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: 6 }}>
                            {dateLabel}
                          </div>
                          {calls.map((call, idx) => {
                            const whoMatch = call.details.match(/Call with\s+(.*?)\s+(ended|failed)/i);
                            const numberDisplay = whoMatch?.[1] || 'Unknown';
                            const durMatch = call.details.match(/Duration:\s*([\d:]+)/);
                            const dur = durMatch ? durMatch[1] : '';
                            return (
                              <div key={idx} onClick={() => setDialNumber(numberDisplay.replace(/\D/g,'').slice(0,10))} className="dialer-recent-row">
                                <span className="dialer-recent-icon-wrapper" style={{ background: getCallColor(call) + '15', color: getCallColor(call) }}>
                                  {getCallIcon(call)}
                                </span>
                                <div className="dialer-recent-details">
                                  <div className="dialer-recent-number">{numberDisplay}</div>
                                  <div className="dialer-recent-meta" style={{ color: getCallColor(call) }}>{getCallLabel(call)}{dur ? ` • ${dur}` : ''}</div>
                                </div>
                                <span className="dialer-recent-time">{new Date(call.timestamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
                              </div>
                            );
                          })}
                        </div>
                      ))
                    )}
                  </div>
                )}

              </div>
            )}
          </div>
          {/* ===== END PHONE DIALER ===== */}

          {/* Theme Toggle */}
          <button className="icon-btn-rect" onClick={toggleTheme} title="Toggle Theme">
            {isLightMode ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <button 
            className="icon-btn-rect" 
            onClick={() => { 
              setUnreadMailCount(0); 
              navigate('/inbox'); 
            }} 
            title="Inbox" 
            style={{ position: 'relative' }}
          >
            <Mail size={20} />
            {location.pathname !== '/inbox' && unreadMailCount > 0 && <span className="badge">{unreadMailCount}</span>}
          </button>
          <button className={`icon-btn-rect comm-hub-trigger ${isCommHubOpen ? 'active' : ''}`} onClick={() => setIsCommHubOpen(!isCommHubOpen)} title="Communication Hub"><MessageSquare size={20} /></button>
          <div className="notification-container" ref={notificationRef}>
            <button className="icon-btn-rect" onClick={() => setIsNotificationOpen(!isNotificationOpen)} title="Notifications">
              <Bell size={20} />
              {notifications.length > 0 && <span className="badge">{notifications.length}</span>}
            </button>
            {isNotificationOpen && (
              <div className="notification-dropdown">
                <div className="dropdown-header" style={{ justifyContent: 'space-between' }}>
                  <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text-primary)' }}>Notifications</div>
                  <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: '10px' }} onClick={() => { setNotifications([]); setIsNotificationOpen(false); }}>Clear All</button>
                </div>
                <div className="notification-list">
                  {notifications.length === 0 ? (
                    <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12px' }}>No new notifications</div>
                  ) : notifications.map((notif, idx) => (
                    <div key={idx} className="notification-item" style={{ cursor: 'pointer' }} onClick={() => {
                      setIsNotificationOpen(false);
                      const msg = notif.message.toLowerCase();
                      if (msg.includes('new message from')) {
                        const match = notif.message.match(/from\s+(.*?):/i);
                        if (match && match[1]) {
                          setActiveChatUser({ username: match[1].trim() });
                          setIsCommHubOpen(true);
                        } else {
                          navigate('/sms-box');
                        }
                      }
                      else if (msg.includes('new chat')) { const sender = notif.message.replace('New chat from ', ''); setActiveChatUser({ username: sender }); setIsCommHubOpen(true); }
                      else if (msg.includes('sales order') || msg.includes('approved')) navigate('/salesorder');
                      else if (msg.includes('free trial')) navigate('/freetrial');
                      else if (msg.includes('follow up') || msg.includes('expired')) navigate('/followup');
                      else if (msg.includes('whatsapp')) navigate('/whatsapp-box');
                      else if (msg.includes('new mail') || msg.includes('mail') || notif.type === 'inbox') navigate('/inbox');
                      else if (msg.includes('call')) navigate('/status');
                    }}>
                      <div className="notification-message">{notif.message}</div>
                      <div className="notification-time">{new Date(notif.time).toLocaleTimeString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>



        <div className="divider"></div>

        <div className="user-profile-container" ref={dropdownRef}>
          <div className="user-profile" onClick={() => setIsDropdownOpen(!isDropdownOpen)}>
            <div className="avatar-square">{initial}</div>
            <div className="user-info">
              <span className="user-name">{userName}</span>
              <span className="user-role-wrap"><span className="user-role">{userRole}</span><ChevronDown size={14} className="chevron-icon" /></span>
            </div>
          </div>
          {isDropdownOpen && (
            <div className="profile-dropdown">
              <div className="dropdown-header">
                <div className="dropdown-avatar">{initial}</div>
                <div className="dropdown-user-info"><span className="dropdown-name">{userName}</span><span className="dropdown-role">{userRole}</span></div>
              </div>
              <div className="dropdown-item" onClick={() => { setIsDropdownOpen(false); navigate('/profile'); }}><User size={16} /><span>My Profile</span></div>
              {(isAdmin || hasModule('SALES INTELLIGENCE')) && (
                <div className="dropdown-item" onClick={() => { setIsDropdownOpen(false); navigate('/sales-intelligence'); }}><Brain size={16} /><span>Sales Intelligence</span></div>
              )}
              {(isAdmin || 
                hasModule('ADMIN CONTROL') || 
                hasModule('SETTINGS') || 
                hasModule('ADMIN: USERS') || 
                hasModule('ACCOUNT CREATE') || 
                hasModule('ACCOUNT DETAILS') || 
                hasModule('ADMIN: ROLES') || 
                hasModule('STATUS PROTOCOLS') || 
                hasModule('MEMBER ACCESS') || 
                hasModule('ADMIN: TEAMS') || 
                hasModule('CREATE TEAM') || 
                hasModule('ADMIN: TERMINAL') || 
                hasModule('ACCESS ACCOUNT') || 
                hasModule('ADMIN: LEADS') || 
                hasModule('LEADS MANAGEMENT') || 
                hasModule('CUSTOM CRM') || 
                hasModule('SIP TRUNK') || 
                hasModule('CALLING EXTENSION')) && (
                <div className="dropdown-item" onClick={() => { setIsDropdownOpen(false); navigate('/settings'); }}><Settings size={16} /><span>Settings</span></div>
              )}
              <div className="dropdown-divider"></div>
              <div className="dropdown-item logout-item" onClick={handleLogoutClick}><LogOut size={16} className="logout-icon" /><span>SIGN OUT</span></div>
            </div>
          )}
        </div>
      </div>

      {/* Communication Hub */}
      <div className={`comm-hub-panel ${isCommHubOpen ? 'open' : ''}`} ref={commHubRef}>
        {activeChatUser ? (
          <div className="ch-chat-view">
            <div className="ch-header">
              <div className="ch-chat-header">
                <button className="ch-back-btn" onClick={() => setActiveChatUser(null)}><ChevronLeft size={20} /></button>
                <div><h3>{activeChatUser.username.toUpperCase()}</h3><span className="ch-subtitle">{activeChatUser.status || 'BUSINESS ASSOCIATE'}</span></div>
              </div>
              <button className="ch-close-btn" onClick={() => setIsCommHubOpen(false)}><X size={20} /></button>
            </div>
            <div className="ch-messages-area" style={{ overflowY: 'auto' }} ref={(el) => { if (el) el.scrollTop = el.scrollHeight; }}>
              {appChats.filter(msg => { if (activeChatUser.username === 'SYSTEM BROADCASTS') return msg.receiverId === 'SYSTEM BROADCASTS'; return (msg.senderId === (loggedUser?.username || 'Admin') && msg.receiverId === activeChatUser.username) || (msg.senderId === activeChatUser.username && msg.receiverId === (loggedUser?.username || 'Admin')); }).map(msg => (
                <div key={msg.id} className={`ch-message-wrap ${msg.senderId === (loggedUser?.username || 'Admin') ? 'sent' : 'received'}`}>
                  <div className="ch-message-bubble">
                    {msg.text?.startsWith('📎 Attachment:') || msg.fileUrl ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Paperclip size={14} />
                          <span style={{ fontWeight: 600 }}>{msg.fileName || msg.text.replace('📎 Attachment: ', '')}</span>
                        </div>
                        <a 
                          href={msg.fileUrl || `/api/uploads/${msg.fileName || msg.text.replace('📎 Attachment: ', '')}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          style={{ color: '#38bdf8', textDecoration: 'underline', fontSize: '11px', marginTop: '2px' }}
                        >
                          View / Download
                        </a>
                      </div>
                    ) : (
                      msg.text
                    )}
                  </div>
                  <div className="ch-message-time">{msg.timestamp}</div>
                </div>
              ))}
            </div>
            {!(activeChatUser.username === 'SYSTEM BROADCASTS' && !hasModule('SYSTEM BROADCASTS')) && (
              <div className="ch-input-area">
                <input type="file" ref={fileInputRef} style={{ display: 'none' }} onChange={handleAttachment} />
                <button className="ch-icon-btn" onClick={() => fileInputRef.current?.click()}><Paperclip size={20} /></button>
                <div className="ch-input-wrap"><input type="text" ref={chatInputRef} placeholder="Type a message..." value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleSendMessage(); }} autoFocus /></div>
                <button className="ch-btn-send" onClick={handleSendMessage}><Send size={16} /></button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="ch-header">
              <div><h3>COMMUNICATION HUB</h3><span className="ch-subtitle">INTERNAL BROADCAST LIST</span></div>
              <button className="ch-close-btn" onClick={() => setIsCommHubOpen(false)}><X size={20} /></button>
            </div>
            <div className="ch-search"><Search size={16} className="ch-search-icon" /><input type="text" placeholder="Find associate..." value={commSearch} onChange={(e) => setCommSearch(e.target.value)} /></div>
            <div className="ch-list">
              <div className="ch-list-item system" onClick={() => setActiveChatUser({ username: 'SYSTEM BROADCASTS', status: 'GLOBAL PROTOCOL' })}>
                <div className="ch-avatar-icon"><Radio size={20} /></div>
                <div className="ch-info"><div className="ch-name">SYSTEM BROADCASTS</div><div className="ch-role">GLOBAL PROTOCOL</div></div>
                <div className="ch-status online"></div>
              </div>
              {(() => {
                const admins = [];
                const normalUsers = [];
                const defaultAdmin = { id: 'admin-000', username: 'Admin', status: 'ADMIN' };
                const allUsers = [defaultAdmin, ...commUsers];
                
                allUsers.forEach(u => {
                  const role = (u.status || '').toUpperCase();
                  const uname = (u.username || '').toUpperCase();
                  if (role === 'ADMIN' || role === 'SYSTEM ADMIN' || uname === 'SYSTEM ADMIN' || uname === 'ADMIN') {
                    admins.push(u);
                  } else {
                    normalUsers.push(u);
                  }
                });
                
                let selectedAdmin = null;
                const systemAdmin = admins.find(u => u.username.toUpperCase() === 'SYSTEM ADMIN' || (u.status || '').toUpperCase() === 'SYSTEM ADMIN');
                
                if (systemAdmin) {
                  selectedAdmin = systemAdmin;
                } else {
                  const realAdmin = admins.find(u => u.id !== 'admin-000');
                  selectedAdmin = realAdmin || defaultAdmin;
                }
                
                return [selectedAdmin, ...normalUsers]
                  .filter(u => u.username.toLowerCase().includes(commSearch.toLowerCase()))
                  .map(u => {
                    const isOnline = onlineUsersList.some(name => name.toLowerCase() === u.username.toLowerCase()) || (loggedUser && u.username.toLowerCase() === (loggedUser.username || '').toLowerCase());
                    return (
                      <div key={u.id} className="ch-list-item user" onClick={() => setActiveChatUser(u)}>
                        <div className="ch-avatar" style={{ backgroundColor: u.status === 'MANAGER' ? 'transparent' : '#10b981', color: u.status === 'MANAGER' ? '#10b981' : '#fff', border: u.status === 'MANAGER' ? '1px solid #10b981' : 'none' }}>{u.username.charAt(0).toUpperCase()}</div>
                        <div className="ch-info"><div className="ch-name">{u.username.toUpperCase()}</div><div className="ch-role">{u.status || 'BUSINESS ASSOCIATE'}</div></div>
                        <div className={`ch-status ${isOnline ? 'online' : 'offline'}`} style={!isOnline ? { backgroundColor: '#ef4444' } : {}} title={!isOnline ? "Offline" : "Online"}></div>
                      </div>
                    );
                  });
              })()}
            </div>
          </>
        )}
      </div>
    </header>
  );
};

export default Navbar;
