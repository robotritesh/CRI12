import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Search, Calendar, Download } from 'lucide-react';
import * as XLSX from 'xlsx';

const Reports = () => {
  const { loggedUser: contextUser, selectedManagerFilter, subordinateMap = {}, subordinateUsernamesMap = {} } = useOutletContext() || {};
  const [users, setUsers] = useState([]);
  const [calls, setCalls] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState(() => {
    const d = new Date();
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
  });

  const [teams, setTeams] = useState([]);

  useEffect(() => {
    const fetchData = () => {
      Promise.all([
        fetch('/api/users').then(res => res.json()).catch(() => []),
        fetch('/api/calls').then(res => res.json()).catch(() => []),
        fetch('/api/teams').then(res => res.json()).catch(() => [])
      ]).then(([usersData, callsData, teamsData]) => {
        setUsers(Array.isArray(usersData) ? usersData : []);
        setCalls(Array.isArray(callsData) ? callsData : []);
        setTeams(Array.isArray(teamsData) ? teamsData : []);
      });
    };

    const fetchCalls = () => {
      fetch('/api/calls').then(res => res.json()).catch(() => []).then(callsData => {
        setCalls(Array.isArray(callsData) ? callsData : []);
      });
    };

    fetchData();
    const interval = setInterval(fetchData, 4000);

    window.addEventListener('callsUpdated', fetchCalls);
    return () => {
      clearInterval(interval);
      window.removeEventListener('callsUpdated', fetchCalls);
    };
  }, []);

  // Helper to parse duration "MM:SS" into seconds
  const parseDuration = (durStr) => {
    if (!durStr) return 0;
    const parts = durStr.split(':');
    if (parts.length === 2) {
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    }
    return 0;
  };

  // Helper to format seconds into "HH:MM:SS"
  const formatDuration = (totalSeconds) => {
    if (totalSeconds === 0) return '00:00:00';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');

    return `${hh}:${mm}:${ss}`;
  };

  const loggedUser = contextUser || (() => {
    try {
      const userStr = sessionStorage.getItem('loggedUser');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  })();

  const norm = (val) => String(val || '').trim().toUpperCase();
  const roleUpper = norm(loggedUser?.status || loggedUser?.role);
  const isAdmin = roleUpper === 'ADMIN' || norm(loggedUser?.username) === 'ADMIN';

  const getUserKeys = (u) =>
    [u?.username, u?.name, u?.number, u?.id].map(norm).filter(Boolean);

  // Collect all subordinate identifiers recursively from teams + users (plus Layout's precomputed maps)
  const getRecursiveSubordinateKeys = (rootKeys) => {
    const allowedKeys = new Set(rootKeys);
    const queue = [...rootKeys];
    const visitedCmds = new Set(rootKeys);

    while (queue.length > 0) {
      const cmdKey = queue.shift();
      const ledTeams = teams.filter(t => t.commander && norm(t.commander) === cmdKey);

      ledTeams.forEach(t => {
        (t.assignedUsers || []).forEach(subId => {
          const subNorm = norm(subId);
          if (!subNorm) return;
          allowedKeys.add(subNorm);

          const matchedUser = users.find(u => getUserKeys(u).includes(subNorm));
          const keysToQueue = matchedUser ? getUserKeys(matchedUser) : [subNorm];
          keysToQueue.forEach(k => {
            allowedKeys.add(k);
            if (!visitedCmds.has(k)) {
              visitedCmds.add(k);
              queue.push(k);
            }
          });
        });
      });
    }

    // Merge Layout's precomputed subordinate maps as fallback
    rootKeys.forEach(k => {
      [...(subordinateMap[k] || []), ...(subordinateUsernamesMap[k] || [])].forEach(val => {
        const vNorm = norm(val);
        if (vNorm) allowedKeys.add(vNorm);
      });
    });
    if (loggedUser?.username) {
      [...(subordinateMap[loggedUser.username] || []), ...(subordinateUsernamesMap[loggedUser.username] || [])].forEach(val => {
        const vNorm = norm(val);
        if (vNorm) allowedKeys.add(vNorm);
      });
    }

    return allowedKeys;
  };

  const loggedUserKeys = getUserKeys(loggedUser);
  const myAllowedKeys = getRecursiveSubordinateKeys(loggedUserKeys);
  const selectedFilterKeys = (isAdmin && selectedManagerFilter && selectedManagerFilter !== 'ALL')
    ? getRecursiveSubordinateKeys([norm(selectedManagerFilter)])
    : null;

  // Process data per user
  const reportData = users
    .filter(user => {
      const targetKeys = getUserKeys(user);
      if (isAdmin) {
        if (selectedFilterKeys) {
          return targetKeys.some(k => selectedFilterKeys.has(k));
        }
        return true;
      }

      if (!loggedUser) return false;

      // Managers, Assistant Managers, Team Leaders see themselves + all allotted/nested team members;
      // Regular users see only their own report (myAllowedKeys only contains loggedUserKeys).
      return targetKeys.some(k => myAllowedKeys.has(k));
    })
    .map(user => {
      const now = Date.now();
      const timeDiff = user.lastActive ? (now - Number(user.lastActive)) : Infinity;
      const isOnline = timeDiff < 120000;
      const isOnCall = !!user.isOnCall && timeDiff < 300000;

      // Filter calls for this user based on date
      const userCalls = calls.filter(c => {
        if (c.agent !== user.username && c.agent !== user.name) return false;

        const callTime = c.timestamp || (c.id > 100000 ? c.id : Date.now());

        if (filterDate) {
          const d = new Date(callTime);
          const offset = d.getTimezoneOffset() * 60000;
          const callDateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
          if (callDateStr !== filterDate) return false;
        }
        return true;
      });

      let incomingCount = 0;
      let incomingSecs = 0;
      let outgoingCount = 0;
      let outgoingSecs = 0;
      let answeredCount = 0;
      const uniqueNumbers = new Set();

      userCalls.forEach(call => {
        uniqueNumbers.add(call.phone);
        const secs = parseDuration(call.duration);
        if (secs > 0) answeredCount++;

        if (call.type === 'INCOMING') {
          incomingCount++;
          incomingSecs += secs;
        } else if (call.type === 'OUTGOING') {
          outgoingCount++;
          outgoingSecs += secs;
        }
      });

      const totalSecs = incomingSecs + outgoingSecs;
      const attemptCount = incomingCount + outgoingCount;

      const assignedTeam = teams.find(t =>
        Array.isArray(t.assignedUsers) &&
        t.assignedUsers.some(id => getUserKeys(user).includes(norm(id)))
      );
      let reportingVal = 'Direct Report';
      if (assignedTeam) {
        reportingVal = assignedTeam.commander ? `${assignedTeam.name} (${assignedTeam.commander})` : assignedTeam.name;
      }

      const safeId = (user.id || Math.floor(Math.random() * 10000)).toString();

      return {
        id: safeId,
        ext: user.extension || `#100${safeId.slice(-1)}`,
        name: user.username || user.number || 'Unknown',
        empCode: `EMP-${safeId.slice(-4)}`,
        designation: (user.status || 'USER').toUpperCase(),
        reporting: reportingVal,
        incoming: incomingCount,
        timeIn: formatDuration(incomingSecs),
        outgoing: outgoingCount,
        timeOut: formatDuration(outgoingSecs),
        unique: uniqueNumbers.size,
        answered: answeredCount,
        attempt: attemptCount,
        count: attemptCount,
        totalTime: formatDuration(totalSecs),
        isOnline,
        isOnCall
      };
    });

  // Filter based on search term
  const filteredData = reportData.filter(row => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase().trim();
    const nameMatch = row.name && row.name.toLowerCase().includes(q);
    const extMatch = row.ext && row.ext.toLowerCase().includes(q);
    const desigMatch = row.designation && row.designation.toLowerCase().includes(q);
    const teamMatch = row.reporting && row.reporting.toLowerCase().includes(q);
    return nameMatch || extMatch || desigMatch || teamMatch;
  });

  // Sort order:
  // Rank 2: Currently IN CALL (Top priority)
  // Rank 1: Has call attempts / call activity today (sorted by attempts descending)
  // Rank 0: 0 calls today (Bottom - sorted alphabetically)
  const getSortRank = (item) => {
    if (item.isOnCall) return 2;
    if (item.attempt > 0 || item.count > 0) return 1;
    return 0;
  };

  filteredData.sort((a, b) => {
    const rankA = getSortRank(a);
    const rankB = getSortRank(b);

    if (rankA !== rankB) {
      return rankB - rankA;
    }

    if (b.attempt !== a.attempt) {
      return b.attempt - a.attempt;
    }

    return (a.name || '').localeCompare(b.name || '');
  });

  // Sort best matches to the top if search term is entered
  if (searchTerm) {
    const q = searchTerm.toLowerCase().trim();
    filteredData.sort((a, b) => {
      const aName = (a.name || '').toLowerCase().trim();
      const bName = (b.name || '').toLowerCase().trim();
      const aExt = (a.ext || '').toLowerCase().trim();
      const bExt = (b.ext || '').toLowerCase().trim();

      const aExact = aName === q || aExt === q;
      const bExact = bName === q || bExt === q;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      const aStart = aName.startsWith(q) || aExt.startsWith(q);
      const bStart = bName.startsWith(q) || bExt.startsWith(q);
      if (aStart && !bStart) return -1;
      if (!aStart && bStart) return 1;

      return 0;
    });
  }

  const renderVal = (val, isGreen = false) => {
    if (val === 0 || val === '0s' || val === '00:00:00') {
      return <span className="text-[var(--text-secondary)] opacity-50">{val}</span>;
    }
    return <span className={isGreen ? 'text-[#13b782] font-extrabold' : ''}>{val}</span>;
  };

  const handleExportExcel = () => {
    if (!filteredData || filteredData.length === 0) {
      alert("No report data available to export.");
      return;
    }

    const exportRows = filteredData.map((row, idx) => ({
      'S.NO': idx + 1,
      'EXT.': row.ext,
      'NAME': (row.name || '').toUpperCase(),
      'EMP CODE': row.empCode,
      'DESIGNATION': row.designation,
      'TEAM (LEAD)': row.reporting,
      'INCOMING CALLS': row.incoming,
      'INCOMING TIME': row.timeIn,
      'OUTGOING CALLS': row.outgoing,
      'OUTGOING TIME': row.timeOut,
      'UNIQUE CALLS': row.unique,
      'ANSWERED CALLS': row.answered,
      'ATTEMPT': row.attempt,
      'COUNT': row.count,
      'TOTAL TIME': row.totalTime
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 10 },
      { wch: 22 },
      { wch: 14 },
      { wch: 22 },
      { wch: 28 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
      { wch: 16 },
      { wch: 12 },
      { wch: 10 },
      { wch: 16 }
    ];

    const wb = XLSX.utils.book_new();
    const dateLabel = filterDate ? filterDate : 'All_Days';
    XLSX.utils.book_append_sheet(wb, ws, "Performance Audit");
    const fileName = `Performance_Audit_Report_${dateLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  return (
    <div className="p-6 bg-[var(--bg-color)] min-h-screen text-[var(--text-primary)]">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-base font-extrabold tracking-widest text-[var(--text-primary)] uppercase m-0">GRANULAR PERFORMANCE AUDIT</h1>
          <div className="text-[10px] font-bold tracking-wider text-[var(--text-secondary)] uppercase mt-0.5">COMPREHENSIVE EXTENSION & CALL LOGIC METRICS</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[var(--bg-surface,#1e293b)] border border-[var(--border-color)] rounded-full px-4 py-1.5 relative shadow-inner">
            <Calendar size={14} className="text-[var(--text-secondary)] shrink-0" />
            <input
              type="date"
              className="bg-transparent border-0 text-[var(--text-primary)] outline-none text-[11px] uppercase cursor-pointer relative"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
            />
            {filterDate && (
              <button
                onClick={() => setFilterDate('')}
                className="bg-transparent border-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer flex items-center px-1 text-xs font-bold"
                title="Clear Date (Show All Days)"
              >
                ✕
              </button>
            )}
          </div>
          {filterDate && (
            <button
              onClick={() => setFilterDate('')}
              className="bg-blue-500/10 border border-blue-500/30 rounded-full px-4 py-2 text-blue-400 text-xs font-bold hover:bg-blue-500/20 transition-colors cursor-pointer"
            >
              SHOW ALL DAYS
            </button>
          )}
          <div className="flex items-center gap-2 bg-[var(--bg-surface,#1e293b)] border border-[var(--border-color)] rounded-full px-4 py-2 w-72">
            <Search size={14} className="text-[var(--text-secondary)] shrink-0" />
            <input
              type="text"
              placeholder="Search associate, extension, role or team..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent border-0 text-[var(--text-primary)] text-xs outline-none w-full placeholder:text-[var(--text-secondary)]"
            />
          </div>
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-full border border-emerald-500/50 shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95 shrink-0"
            title="Download Performance Audit Report in Excel (.xlsx)"
          >
            <Download size={14} /> EXPORT EXCEL
          </button>
        </div>
      </div>

      <div className="bg-[var(--bg-surface,#1e293b)] border border-[var(--border-color)] rounded-xl overflow-x-auto shadow-sm">
        <table className="w-full border-collapse text-[10px] font-bold uppercase">
          <thead>
            <tr>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">EXT.</th>
              <th className="p-4 text-left border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">NAME</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">EMP CODE</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">DESIGNATION</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">TEAM (LEAD)</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">INCOMING</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">TIME (IN)</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">OUTGOING</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">TIME (OUT)</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">UNIQUE</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">ANSWERED</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">ATTEMPT</th>
              <th className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">COUNT</th>
              <th className="p-4 text-center border-b border-[var(--border-color)] text-[var(--text-secondary)] bg-white/[0.02] tracking-wider whitespace-nowrap">TOTAL TIME</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map(row => (
              <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                <td className="p-4 text-center border-b border-r border-[var(--border-color)] text-[#13b782] font-mono">{row.ext}</td>
                <td className="p-4 text-left border-b border-r border-[var(--border-color)] text-[var(--text-primary)] whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-[var(--border-color)] flex items-center justify-center text-[11px] text-[var(--text-primary)] font-bold relative shrink-0">
                      {row.name.charAt(0).toUpperCase()}
                      {row.isOnCall && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-[var(--bg-surface,#1e293b)] shadow-[0_0_6px_#ef4444] animate-pulse"
                          title="In Call"
                        />
                      )}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold">{row.name.toUpperCase()}</span>
                      {row.isOnCall && (
                        <span className="text-[9px] text-rose-500 font-bold tracking-wider">● IN CALL</span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)]">{row.empCode}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)]">{row.designation}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)] text-[var(--text-secondary)]">{row.reporting}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.incoming)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.timeIn)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.outgoing)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.timeOut)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.unique, true)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.answered, true)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.attempt)}</td>
                <td className="p-4 text-center border-b border-r border-[var(--border-color)]">{renderVal(row.count)}</td>
                <td className="p-4 text-center border-b border-[var(--border-color)]">{renderVal(row.totalTime, true)}</td>
              </tr>
            ))}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan="14" className="p-8 text-center text-[var(--text-secondary)] opacity-50">
                  NO DATA FOUND
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Reports;
