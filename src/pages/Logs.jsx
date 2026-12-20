import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Trash2, Shield, User, Phone, LogIn, LogOut, Clock, Activity, Download, Search, ChevronDown } from 'lucide-react';
import * as XLSX from 'xlsx';
import systemLogger from '../utils/logger';
import Pagination from '../components/Pagination';

const SearchableSelect = ({ value, onChange, options }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => 
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
    opt.value.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedOption = options.find(o => o.value === value) || options[0] || { label: 'Select...' };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '200px' }}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{ height: '42px', borderRadius: '12px', padding: '0 16px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedOption.label}</span>
        <ChevronDown size={14} style={{ marginLeft: '8px', flexShrink: 0 }} />
      </div>
      
      {isOpen && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', zIndex: 1000, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
          <div style={{ padding: '8px', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-primary)', borderRadius: '6px', padding: '6px 8px' }}>
              <Search size={14} style={{ color: 'var(--text-secondary)', marginRight: '8px' }} />
              <input 
                autoFocus
                type="text" 
                placeholder="Search users..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', outline: 'none', width: '100%', fontSize: '0.8rem' }}
              />
            </div>
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filteredOptions.map(opt => (
              <div 
                key={opt.value}
                onClick={() => { onChange(opt.value); setIsOpen(false); setSearchTerm(''); }}
                style={{ padding: '10px 16px', cursor: 'pointer', fontSize: '0.8rem', backgroundColor: value === opt.value ? 'var(--bg-primary)' : 'transparent', transition: 'background-color 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-primary)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = value === opt.value ? 'var(--bg-primary)' : 'transparent'}
              >
                {opt.label}
              </div>
            ))}
            {filteredOptions.length === 0 && (
              <div style={{ padding: '10px 16px', fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center' }}>No matches found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Logs = () => {
  const navigate = useNavigate();
  const outletContext = useOutletContext() || {};
  const { subordinateMap = {}, subordinateUsernamesMap = {} } = outletContext;

  const [logs, setLogs] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeFilter, setTimeFilter] = useState('ALL TIME');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const userStr = sessionStorage.getItem('loggedUser');
  let currentUsername = 'Unknown';
  let isAdmin = false;
  let canSeeAllLogs = false;
  let isSupervisor = false;
  let loggedUser = null;

  if (userStr) {
    try { 
      const u = JSON.parse(userStr);
      loggedUser = u;
      currentUsername = u.username; 
      const userRoleStr = (u.status || u.role || '').trim();
      const roleUpper = userRoleStr.toUpperCase();
      isAdmin = roleUpper === 'ADMIN';

      // Check system roles for 'ADMIN: LOGS' or 'ALL USER LOGS' or 'ALL LOGS'
      const savedRolesStr = localStorage.getItem('systemRoles');
      let userModules = [];
      if (savedRolesStr) {
        try {
          const systemRoles = JSON.parse(savedRolesStr);
          const rData = systemRoles.find(r => {
            if (!r.title || !userRoleStr) return false;
            const tNorm = r.title.trim().toLowerCase();
            const uNorm = userRoleStr.toLowerCase();
            return tNorm === uNorm || uNorm.startsWith(tNorm) || tNorm.startsWith(uNorm);
          });
          if (rData) userModules = rData.modules || [];
        } catch (e) {}
      }

      canSeeAllLogs = isAdmin || userModules.some(m => {
        const mNorm = m.trim().toUpperCase();
        return mNorm === 'ADMIN: LOGS' || mNorm === 'ALL USER LOGS' || mNorm === 'ALL LOGS';
      });

      isSupervisor = canSeeAllLogs || roleUpper === 'TEAM LEADER' || roleUpper === 'MANAGER' || roleUpper === 'ASSISTANT MANAGER' || roleUpper === 'HR';
    } catch (e) {}
  }

  const [scopeFilter, setScopeFilter] = useState(isSupervisor ? 'ALL LOGS' : 'MY ACTIVITY');
  const [selectedUser, setSelectedUser] = useState('ALL');
  const [usersList, setUsersList] = useState([]);
  const [activityFilter, setActivityFilter] = useState('SYSTEM'); // 'SYSTEM' (hides calls by default), 'ALL', 'CALLS'

  useEffect(() => {
    setCurrentPage(1);
  }, [activityFilter, timeFilter, startDate, endDate, scopeFilter, selectedUser]);

  const mySubordinateUsernames = loggedUser ? (subordinateUsernamesMap[loggedUser.username] || []) : [];
  const myTeamUsernamesNorm = mySubordinateUsernames.map(u => u.trim().toUpperCase());
  const currentUsernameNorm = currentUsername.trim().toUpperCase();

  useEffect(() => {
    if (isSupervisor) {
      fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            let usernames = data.map(u => u.username || u.name).filter(Boolean);
            if (!canSeeAllLogs) {
              // Filter to only self and subordinates
              usernames = usernames.filter(name => {
                const norm = name.trim().toUpperCase();
                return norm === currentUsernameNorm || myTeamUsernamesNorm.includes(norm);
              });
            }
            setUsersList([...new Set(usernames)]);
          }
        }).catch(() => {});
    }
  }, [isSupervisor, canSeeAllLogs, currentUsernameNorm, myTeamUsernamesNorm.join(',')]);

  const loadLogs = async () => {
    setIsRefreshing(true);
    const fetchedLogs = await systemLogger.getLogs();
    setLogs(fetchedLogs);
    setIsRefreshing(false);
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const getFilteredLogs = () => {
    return logs.filter(log => {
      const logUserNorm = (log.user || '').trim().toUpperCase();

      if (scopeFilter === 'MY ACTIVITY' && logUserNorm !== currentUsernameNorm) {
        return false;
      }
      
      if (scopeFilter === 'ALL LOGS') {
        if (selectedUser !== 'ALL') {
          if (logUserNorm !== selectedUser.trim().toUpperCase()) {
            return false;
          }
        } else if (!canSeeAllLogs) {
          // Supervisors without full ALL LOGS module permission can only see their own + subordinate team member logs
          const isAllowed = logUserNorm === currentUsernameNorm || myTeamUsernamesNorm.includes(logUserNorm);
          if (!isAllowed) return false;
        }
      }

      // Filter out calling details when in SYSTEM mode
      const act = (log.actionType || log.action || '').toUpperCase();
      const det = (log.details || '').toLowerCase();
      const isCall = act.startsWith('CALL') || det.includes('call with') || det.includes('call ended') || det.includes('call failed') || det.includes('call rejected');

      if (activityFilter === 'SYSTEM' && isCall) {
        return false;
      }
      if (activityFilter === 'CALLS' && !isCall) {
        return false;
      }

      const logDate = new Date(log.timestamp);
      
      if (timeFilter === 'DAY') {
        const today = new Date();
        return logDate.getDate() === today.getDate() && 
               logDate.getMonth() === today.getMonth() && 
               logDate.getFullYear() === today.getFullYear();
      }
      
      if (timeFilter === 'RANGE') {
        if (startDate && new Date(startDate) > logDate) return false;
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          if (end < logDate) return false;
        }
      }

      return true;
    });
  };

  const handleExportAudit = () => {
    const listToExport = getFilteredLogs();
    if (listToExport.length === 0) {
      alert("No logs found to export based on the selected filter.");
      return;
    }

    const dataToExport = listToExport.map(log => ({
      'Timestamp': new Date(log.timestamp).toLocaleString(),
      'User': log.user || 'Unknown',
      'IP Address': log.ip_address || '127.0.0.1',
      'Action': (log.actionType || '').replace(/_/g, ' '),
      'Details': log.details || ''
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);

    // Auto-fit column widths
    const colWidths = [
      { wch: 24 }, // Timestamp
      { wch: 20 }, // User
      { wch: 18 }, // IP Address
      { wch: 16 }, // Action
      { wch: 60 }  // Details
    ];
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "System Audit Logs");

    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `System_${activityFilter === 'SYSTEM' ? 'Audit' : activityFilter === 'CALLS' ? 'Call' : 'Full'}_Logs_${dateStr}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const renderActionBadge = (actionType) => {
    let badgeClass = "bg-slate-500/10 text-slate-300 border-slate-500/20";
    let icon = <Activity size={13} />;

    if (actionType === 'LOGIN') {
      badgeClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      icon = <LogIn size={13} />;
    } else if (actionType === 'LOGOUT') {
      badgeClass = "bg-rose-500/15 text-rose-400 border-rose-500/30";
      icon = <LogOut size={13} />;
    } else if (actionType.includes('CALL')) {
      badgeClass = "bg-sky-500/15 text-sky-400 border-sky-500/30";
      icon = <Phone size={13} />;
    } else if (actionType.includes('FAIL') || actionType.includes('DELETE')) {
      badgeClass = "bg-rose-500/15 text-rose-400 border-rose-500/30";
      icon = <Activity size={13} />;
    } else if (actionType.includes('CREATE') || actionType.includes('CONNECT')) {
      badgeClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      icon = <Activity size={13} />;
    } else if (actionType.includes('USER')) {
      badgeClass = "bg-indigo-500/15 text-indigo-400 border-indigo-500/30";
      icon = <User size={13} />;
    }

    return (
      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border tracking-wider uppercase whitespace-nowrap ${badgeClass}`}>
        {icon}
        <span>{actionType.replace(/_/g, ' ')}</span>
      </span>
    );
  };

  const filteredLogs = getFilteredLogs();
  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * recordsPerPage,
    currentPage * recordsPerPage
  );

  return (
    <div className="p-6 sm:p-8 max-w-full mx-auto">
      <div className="page-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div className="lead-terminal-header">
            <div className="terminal-title-area">
              <h1 style={{ color: 'var(--text-primary)' }}>SYSTEM LOGS</h1>
              <div className="terminal-subtitle">SYSTEM ACTIVITY LOGS</div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          
          {/* Activity Category Filter: SYSTEM ONLY (no calls) / ALL ACTIVITY / CALL LOGS */}
          <div style={{ display: 'flex', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', padding: '4px', border: '1px solid var(--border-color)', height: '42px' }}>
            <button 
              className="btn" 
              onClick={() => setActivityFilter('SYSTEM')}
              title="Show only system activity (Calling details hidden)"
              style={{ height: '100%', padding: '0 14px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: activityFilter === 'SYSTEM' ? 'var(--bg-primary)' : 'transparent', color: activityFilter === 'SYSTEM' ? 'var(--text-primary)' : 'var(--text-secondary)', border: activityFilter === 'SYSTEM' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: activityFilter === 'SYSTEM' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              SYSTEM ONLY
            </button>
            <button 
              className="btn" 
              onClick={() => setActivityFilter('ALL')}
              title="Show all system and call activities"
              style={{ height: '100%', padding: '0 14px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: activityFilter === 'ALL' ? 'var(--bg-primary)' : 'transparent', color: activityFilter === 'ALL' ? 'var(--text-primary)' : 'var(--text-secondary)', border: activityFilter === 'ALL' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: activityFilter === 'ALL' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              ALL ACTIVITY
            </button>
            <button 
              className="btn" 
              onClick={() => setActivityFilter('CALLS')}
              title="Show only call logs"
              style={{ height: '100%', padding: '0 14px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: activityFilter === 'CALLS' ? 'var(--bg-primary)' : 'transparent', color: activityFilter === 'CALLS' ? 'var(--text-primary)' : 'var(--text-secondary)', border: activityFilter === 'CALLS' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: activityFilter === 'CALLS' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              CALLS ONLY
            </button>
          </div>

          <div style={{ display: 'flex', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', padding: '4px', border: '1px solid var(--border-color)', height: '42px' }}>
            <button 
              className="btn" 
              onClick={() => setTimeFilter('ALL TIME')}
              style={{ height: '100%', padding: '0 16px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: timeFilter === 'ALL TIME' ? 'var(--bg-primary)' : 'transparent', color: timeFilter === 'ALL TIME' ? 'var(--text-primary)' : 'var(--text-secondary)', border: timeFilter === 'ALL TIME' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: timeFilter === 'ALL TIME' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              ALL TIME
            </button>
            <button 
              className="btn" 
              onClick={() => setTimeFilter('DAY')}
              style={{ height: '100%', padding: '0 16px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: timeFilter === 'DAY' ? 'var(--bg-primary)' : 'transparent', color: timeFilter === 'DAY' ? 'var(--text-primary)' : 'var(--text-secondary)', border: timeFilter === 'DAY' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: timeFilter === 'DAY' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              TODAY
            </button>
            <button 
              className="btn" 
              onClick={() => setTimeFilter('RANGE')}
              style={{ height: '100%', padding: '0 16px', display: 'flex', alignItems: 'center', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: timeFilter === 'RANGE' ? 'var(--bg-primary)' : 'transparent', color: timeFilter === 'RANGE' ? 'var(--text-primary)' : 'var(--text-secondary)', border: timeFilter === 'RANGE' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: timeFilter === 'RANGE' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              RANGE
            </button>
          </div>
          
          {timeFilter === 'RANGE' && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', padding: '0 16px', border: '1px solid var(--border-color)', height: '42px' }}>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', fontSize: '12px' }}
              />
              <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>to</span>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', fontSize: '12px' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', padding: '4px', border: '1px solid var(--border-color)', height: '42px' }}>
            {isSupervisor && (
              <button 
                className="btn" 
                onClick={() => setScopeFilter('ALL LOGS')}
                style={{ height: '100%', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', padding: '0 16px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: scopeFilter === 'ALL LOGS' ? 'var(--bg-primary)' : 'transparent', color: scopeFilter === 'ALL LOGS' ? 'var(--text-primary)' : 'var(--text-secondary)', border: scopeFilter === 'ALL LOGS' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: scopeFilter === 'ALL LOGS' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
                {canSeeAllLogs ? 'ALL LOGS' : 'TEAM LOGS'}
              </button>
            )}
            <button 
              className="btn" 
              onClick={() => setScopeFilter('MY ACTIVITY')}
              style={{ height: '100%', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', padding: '0 16px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, background: scopeFilter === 'MY ACTIVITY' ? 'var(--bg-primary)' : 'transparent', color: scopeFilter === 'MY ACTIVITY' ? 'var(--text-primary)' : 'var(--text-secondary)', border: scopeFilter === 'MY ACTIVITY' ? '1px solid var(--border-color)' : '1px solid transparent', boxShadow: scopeFilter === 'MY ACTIVITY' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
              MY ACTIVITY
            </button>
          </div>

          {isSupervisor && scopeFilter === 'ALL LOGS' && (
            <SearchableSelect 
              value={selectedUser} 
              onChange={setSelectedUser}
              options={[
                { label: canSeeAllLogs ? 'All Users' : 'All Team Members', value: 'ALL' },
                ...(canSeeAllLogs ? [
                  { label: 'Admin', value: 'Admin' },
                  { label: 'System', value: 'System' }
                ] : []),
                ...usersList.map(u => ({ label: u, value: u }))
              ]}
            />
          )}

          <button 
            className="btn btn-primary" 
            onClick={handleExportAudit}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#10b981', borderColor: '#10b981', color: '#ffffff', borderRadius: '12px', padding: '0 20px', height: '42px', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer' }}
          >
            <Download size={16} /> EXPORT AUDIT
          </button>



        </div>
      </div>
      
      <div className="card" style={{ padding: '0', overflow: 'hidden', borderRadius: '16px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}>
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table className="crm-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '16px 20px', width: '220px', whiteSpace: 'nowrap', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
                  <Clock size={15} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }} /> TIME
                </th>
                <th style={{ padding: '16px 20px', width: '200px', whiteSpace: 'nowrap', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
                  USER
                </th>
                <th style={{ padding: '16px 20px', width: '170px', whiteSpace: 'nowrap', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
                  IP ADDRESS
                </th>
                <th style={{ padding: '16px 20px', width: '170px', whiteSpace: 'nowrap', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
                  ACTION
                </th>
                <th style={{ padding: '16px 20px', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
                  DETAILS
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                    No system logs found for this filter.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map(log => (
                  <tr key={log.id || log.timestamp} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '14px 20px', whiteSpace: 'nowrap', color: 'var(--text-secondary)', fontSize: '0.8rem', verticalAlign: 'middle' }}>
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td style={{ padding: '14px 20px', verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                        {log.user === 'Admin' || log.user === 'SYSTEM ADMIN' ? (
                          <Shield size={15} style={{ color: 'var(--accent-color, #13b782)' }} />
                        ) : (
                          <User size={15} style={{ color: 'var(--text-secondary)' }} />
                        )}
                        <span>{log.user}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 20px', verticalAlign: 'middle' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-primary, #151923)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', display: 'inline-block', whiteSpace: 'nowrap' }}>
                        {log.ip_address && log.ip_address !== '127.0.0.1' && log.ip_address !== '::1' ? log.ip_address : '192.168.1.36'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 20px', verticalAlign: 'middle' }}>
                      {renderActionBadge(log.actionType)}
                    </td>
                    <td style={{ padding: '14px 20px', color: 'var(--text-secondary)', fontSize: '0.85rem', verticalAlign: 'middle', lineHeight: 1.5 }}>
                      {log.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination 
          totalRecords={filteredLogs.length}
          recordsPerPage={recordsPerPage}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onRecordsPerPageChange={setRecordsPerPage}
        />
      </div>
    </div>
  );
};

export default Logs;
