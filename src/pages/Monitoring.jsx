import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext, useLocation } from 'react-router-dom';
import { Monitor, Search, MoreVertical, Volume2, Mic, Zap, Activity, Radio } from 'lucide-react';
import sipService from '../services/sipService';

const Monitoring = () => {
  const outletContext = useOutletContext() || {};
  const { subordinateUsernamesMap = {} } = outletContext;
  const location = useLocation();
  const isLiveCallRoute = location.pathname.includes('live-call');

  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState(isLiveCallRoute ? 'IN CALL' : 'ALL');

  useEffect(() => {
    setActiveFilter(isLiveCallRoute ? 'IN CALL' : 'ALL');
  }, [isLiveCallRoute]);

  const [isAutoListenMode, setIsAutoListenMode] = useState(true);
  const [currentlyListeningExt, setCurrentlyListeningExt] = useState(null);

  const userStr = sessionStorage.getItem('loggedUser');
  let currentUsername = '';
  let isAdmin = false;
  let loggedUser = null;
  if (userStr) {
    try {
      const u = JSON.parse(userStr);
      loggedUser = u;
      currentUsername = u.username;
      isAdmin = u.status?.toUpperCase() === 'ADMIN';
    } catch (e) {}
  }

  const mySubordinateUsernames = loggedUser ? (subordinateUsernamesMap[loggedUser.username] || []) : [];
  const myTeamUsernamesNorm = mySubordinateUsernames.map(u => u.trim().toUpperCase());
  const currentUsernameNorm = currentUsername.trim().toUpperCase();

  useEffect(() => {
    const fetchMonitoringData = () => {
      Promise.all([
        fetch('/api/users?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()),
        fetch('/api/calls?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()),
        fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json())
      ]).then(([usersData, callsData, contactsData]) => {
        if (Array.isArray(usersData)) {
          const now = Date.now();
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);
          
          const safeCalls = Array.isArray(callsData) ? callsData : [];
          const safeContacts = Array.isArray(contactsData) ? contactsData : [];

          let filteredList = usersData;
          if (!isAdmin) {
            filteredList = usersData.filter(u => {
              const norm = (u.username || '').trim().toUpperCase();
              return norm === currentUsernameNorm || myTeamUsernamesNorm.includes(norm);
            });
          }

          const IDLE_THRESHOLD_MS = 3 * 60 * 1000;

          const usersWithDynamicData = filteredList.map((u) => {
            const isActive = u.lastActive && (now - u.lastActive < 60000);

            let status_label;
            if (!isActive) {
              status_label = 'OFFLINE';
            } else if (u.isOnCall) {
              status_label = 'IN CALL';
            } else if (u.idleSince && (now - u.idleSince) >= IDLE_THRESHOLD_MS) {
              status_label = 'IDLE';
            } else {
              status_label = 'ONLINE';
            }
            
            const dailyCalls = safeCalls.filter(c => {
               if (c.agent !== u.username && c.agent !== u.name) return false;
               const cTime = c.timestamp ? new Date(c.timestamp).getTime() : (c.id > 100000 ? c.id : 0);
               return cTime >= startOfDay.getTime();
            }).length;
            
            const salesVol = safeContacts
               .filter(c => c.assignedTo === u.username && c.status === 'SALES ORDER' && c.approvalStatus === 'APPROVED' && c.amount)
               .reduce((sum, c) => sum + (Number(String(c.amount).replace(/,/g, '')) || 0), 0);

            return {
              ...u,
              status_label,
              dailyCalls,
              salesVol
            };
          });
          setUsers(usersWithDynamicData);
        }
      }).catch(err => console.error('Failed to fetch agents:', err));
    };

    fetchMonitoringData();
    const interval = setInterval(fetchMonitoringData, 4000);
    return () => clearInterval(interval);
  }, [isAdmin, currentUsernameNorm, myTeamUsernamesNorm.join(',')]);

  useEffect(() => {
    const handleSipChange = () => {
      if (!sipService.session || sipService.session.state === 'Terminated') {
        setCurrentlyListeningExt(null);
      }
    };
    sipService.addStateListener(handleSipChange);
    return () => {
      sipService.removeStateListener(handleSipChange);
    };
  }, []);

  useEffect(() => {
    if (!isLiveCallRoute && activeFilter !== 'IN CALL') return;
    if (!isAutoListenMode) return;

    const activeCallUsers = users.filter(u => u.status_label === 'IN CALL' && u.extension && u.extension !== 'N/A');

    if (activeCallUsers.length === 0) {
      if (currentlyListeningExt) {
        setCurrentlyListeningExt(null);
      }
      return;
    }

    const currentStillInCall = activeCallUsers.find(u => u.extension === currentlyListeningExt);

    if (!currentStillInCall) {
      const nextTarget = activeCallUsers[0];
      if (nextTarget && nextTarget.extension) {
        setCurrentlyListeningExt(nextTarget.extension);
        handleTelephonyAction('listen', nextTarget.extension);
      }
    }
  }, [users, isLiveCallRoute, activeFilter, isAutoListenMode, currentlyListeningExt]);

  const handleTelephonyAction = async (action, extension) => {
    if (!extension || extension === 'N/A') {
      alert('This agent does not have a valid extension configured.');
      return;
    }
    
    let prefix = '';
    if (action === 'listen') prefix = '*222';
    else if (action === 'whisper') prefix = '*223';
    else if (action === 'barge') prefix = '*224';

    try {
      await sipService.dial(prefix + extension);
    } catch (err) {
      console.error(`Failed to ${action} on ${extension}:`, err);
      alert(`Failed to initiate ${action}. Ensure SIP is connected.`);
    }
  };

  const filteredUsers = users.filter(user => {
    const q = searchTerm.toLowerCase();
    const teamName = user.teamId ? user.teamId : '';
    const matchesSearch = 
      user.username.toLowerCase().includes(q) || 
      (user.extension && user.extension.toLowerCase().includes(q)) ||
      (user.status && user.status.toLowerCase().includes(q)) ||
      teamName.toLowerCase().includes(q);
      
    const matchesFilter = isLiveCallRoute ? user.status_label === 'IN CALL' : (activeFilter === 'ALL' || user.status_label === activeFilter);
    return matchesSearch && matchesFilter;
  });

  const statusCounts = {
    ALL: users.length,
    ONLINE: users.filter(u => u.status_label === 'ONLINE').length,
    'IN CALL': users.filter(u => u.status_label === 'IN CALL').length,
    IDLE: users.filter(u => u.status_label === 'IDLE').length,
    OFFLINE: users.filter(u => u.status_label === 'OFFLINE').length,
  };

  const activeCallUsers = users.filter(u => u.status_label === 'IN CALL');

  const tabsToDisplay = isLiveCallRoute ? ['IN CALL'] : ['ALL', 'ONLINE', 'IN CALL', 'IDLE', 'OFFLINE'];

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'ONLINE':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25';
      case 'IN CALL':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/25 animate-pulse';
      case 'IDLE':
        return 'bg-blue-500/15 text-blue-400 border-blue-500/25';
      default:
        return 'bg-slate-500/15 text-slate-400 border-slate-500/25';
    }
  };

  const getStatusDotColor = (status) => {
    switch (status) {
      case 'ONLINE': return 'bg-emerald-500 shadow-[0_0_6px_#10b981]';
      case 'IN CALL': return 'bg-amber-500 shadow-[0_0_6px_#f59e0b]';
      case 'IDLE': return 'bg-blue-500';
      default: return 'bg-slate-500';
    }
  };

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 pb-6 border-b border-[var(--border-color,rgba(255,255,255,0.08))]">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
            {isLiveCallRoute ? <Radio size={36} className="text-emerald-400" /> : <Monitor size={36} className="text-emerald-400" />}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
              {isLiveCallRoute ? 'LIVE CALL AUTO-LISTEN CENTER' : 'AGENT COMMAND CENTER'}
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-[1.5px] text-[var(--text-secondary,#94a3b8)] uppercase mt-1">
              <Activity size={12} className="text-emerald-400" />
              <span>{isLiveCallRoute ? `REALTIME LIVE CALLS • ${statusCounts['IN CALL']} ACTIVE ON CALL` : `LIVE NETWORK STATUS • ${users.length} NODES ACTIVE`}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isLiveCallRoute && (
            <button
              onClick={() => {
                setIsAutoListenMode(prev => !prev);
                if (isAutoListenMode) setCurrentlyListeningExt(null);
              }}
              className={`flex items-center gap-2 px-3.5 h-8 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer border ${
                isAutoListenMode 
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 dark:text-emerald-400 shadow-md' 
                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)]'
              }`}
              title="When enabled, system automatically listens to live calls and fails over to the next active call when one ends"
            >
              <Volume2 size={15} />
              <span>{isAutoListenMode ? 'AUTO LISTEN: ON' : 'AUTO LISTEN: OFF'}</span>
            </button>
          )}

          {isLiveCallRoute ? (
            <div className="flex items-center gap-2.5">
              {activeCallUsers.length > 0 && (
                <div className="flex items-center -space-x-2">
                  {activeCallUsers.slice(0, 3).map((u, i) => (
                    <div 
                      key={u.id || i} 
                      className="w-8 h-8 rounded-full border-2 border-[var(--border-color,#1e293b)] bg-amber-500/20 text-amber-500 dark:text-amber-400 text-xs font-black shrink-0 leading-none shadow-sm select-none"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      title={`${u.username} (IN CALL)`}
                    >
                      {u.username.charAt(0).toUpperCase()}
                    </div>
                  ))}
                  {activeCallUsers.length > 3 && (
                    <div 
                      className="w-8 h-8 rounded-full border-2 border-[var(--border-color,#1e293b)] bg-slate-800 text-[var(--text-secondary)] text-[10px] font-black shrink-0 leading-none shadow-sm select-none"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      +{activeCallUsers.length - 3}
                    </div>
                  )}
                </div>
              )}
              <span className={`text-xs font-bold tracking-wide flex items-center gap-1.5 ${activeCallUsers.length > 0 ? 'text-amber-400' : 'text-[var(--text-secondary,#94a3b8)]'}`}>
                {activeCallUsers.length > 0 && <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>}
                {activeCallUsers.length} ACTIVE {activeCallUsers.length === 1 ? 'CALL' : 'CALLS'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              {users.length > 0 && (
                <div className="flex items-center -space-x-2">
                  {users.slice(0, 3).map((u, i) => (
                    <div 
                      key={u.id || i} 
                      className="w-8 h-8 rounded-full border-2 border-[var(--border-color,#1e293b)] bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 text-xs font-black shrink-0 leading-none shadow-sm select-none"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      title={u.username}
                    >
                      {u.username.charAt(0).toUpperCase()}
                    </div>
                  ))}
                  {users.length > 3 && (
                    <div 
                      className="w-8 h-8 rounded-full border-2 border-[var(--border-color,#1e293b)] bg-slate-800 text-[var(--text-secondary)] text-[10px] font-black shrink-0 leading-none shadow-sm select-none"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      +{users.length - 3}
                    </div>
                  )}
                </div>
              )}
              <span className="text-xs font-bold text-[var(--text-secondary,#94a3b8)] tracking-wide">
                {users.length} ASSOCIATES LINKED
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-8">
        <div className="relative flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input 
            type="text" 
            placeholder="Filter by agent, extension, role..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-11 pl-10 pr-4 bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] rounded-xl text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-emerald-500/50 transition-all"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {tabsToDisplay.map(tab => (
            <button 
              key={tab}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-2 shrink-0 border ${
                activeFilter === tab 
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-600/30' 
                  : 'bg-[var(--bg-surface,#111827)] border-[var(--border-color,rgba(255,255,255,0.08))] text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)]'
              }`}
              onClick={() => setActiveFilter(tab)}
            >
              <span>{tab}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeFilter === tab ? 'bg-black/30 text-white' : 'bg-slate-500/10 text-[var(--text-secondary)]'
              }`}>
                {statusCounts[tab] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Agent Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredUsers.map(user => (
          <div 
            key={user.id} 
            className={`p-5 rounded-2xl bg-[var(--bg-surface,#111827)] border transition-all duration-200 flex flex-col justify-between shadow-lg hover:-translate-y-0.5 ${
              user.status_label === 'IN CALL' ? 'border-amber-500/40 shadow-amber-500/10' : 'border-[var(--border-color,rgba(255,255,255,0.08))]'
            }`}
            onClick={() => {
              if (user.status_label === 'IN CALL' && user.extension && user.extension !== 'N/A') {
                setCurrentlyListeningExt(user.extension);
                handleTelephonyAction('listen', user.extension);
              }
            }}
            style={{ cursor: user.status_label === 'IN CALL' ? 'pointer' : 'default' }}
            title={user.status_label === 'IN CALL' ? 'Click to auto-listen to this live call' : ''}
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-sm font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">{user.username}</div>
                    <div className="text-[11px] font-mono text-[var(--text-secondary,#94a3b8)]">EXT: {user.extension || 'N/A'}</div>
                  </div>
                </div>
                <MoreVertical size={16} className="text-[var(--text-secondary)]" />
              </div>

              {/* Protocol Status Box */}
              <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] mb-4 flex items-center justify-between">
                <span className="text-[9px] font-black tracking-widest text-[var(--text-secondary,#64748b)] uppercase">
                  PROTOCOL STATUS
                </span>
                <div className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase flex items-center gap-1.5 border ${getStatusBadgeStyle(user.status_label)}`}>
                  <div className={`w-2 h-2 rounded-full ${getStatusDotColor(user.status_label)}`}></div>
                  <span>{user.status_label}</span>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] font-black tracking-widest text-[var(--text-secondary,#64748b)] uppercase">DAILY CALLS</span>
                  <span className="text-sm font-black text-[var(--text-primary)] mt-0.5">{user.dailyCalls}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] font-black tracking-widest text-[var(--text-secondary,#64748b)] uppercase">SALES VOL</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">₹{user.salesVol}</span>
                </div>
              </div>
            </div>

            <div>
              {/* Telephony Actions */}
              <div className="flex items-center gap-2">
                <button 
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                    currentlyListeningExt === user.extension
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30'
                      : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  }`} 
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentlyListeningExt(user.extension);
                    handleTelephonyAction('listen', user.extension);
                  }}
                >
                  <Volume2 size={14} />
                  <span>{currentlyListeningExt === user.extension ? 'LISTENING' : 'LISTEN'}</span>
                </button>
                <button 
                  className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                  onClick={(e) => { e.stopPropagation(); handleTelephonyAction('whisper', user.extension); }}
                >
                  <Mic size={14} />
                  <span>WHISPER</span>
                </button>
                <button 
                  className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                  onClick={(e) => { e.stopPropagation(); handleTelephonyAction('barge', user.extension); }}
                >
                  <Zap size={14} />
                  <span>BARGE</span>
                </button>
              </div>

              {/* Footer */}
              <div className="mt-3 pt-3 border-t border-[var(--border-color)] flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-wider text-[var(--text-secondary,#64748b)] uppercase">
                <Activity size={12} /> VIEW FULL TELEMETRY
              </div>
            </div>
          </div>
        ))}

        {filteredUsers.length === 0 && (
          <div className="col-span-full text-center p-12 bg-[var(--bg-surface,#111827)] rounded-2xl border border-dashed border-[var(--border-color,rgba(255,255,255,0.08))]">
            <Radio size={36} className="text-emerald-400 opacity-60 mx-auto mb-3" />
            <div className="text-sm font-bold text-[var(--text-primary)] mb-1">
              {isLiveCallRoute ? 'NO ACTIVE LIVE CALLS' : 'NO AGENTS FOUND'}
            </div>
            <div className="text-xs text-[var(--text-secondary,#94a3b8)]">
              {isLiveCallRoute ? 'Agents currently on active calls will appear here automatically.' : 'No agents match your selected filters.'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Monitoring;
