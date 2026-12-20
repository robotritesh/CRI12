import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Clock, User, Search, Award, TrendingUp, Target, Users, RefreshCw, ChevronLeft, ChevronRight, X, Calendar as CalendarIcon } from 'lucide-react';

const ActiveTime = () => {
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const [serverTimeOffset, setServerTimeOffset] = useState(0);

  const { selectedManagerFilter, subordinateMap = {}, subordinateUsernamesMap = {} } = useOutletContext() || {};

  // Date Navigation State for personal / modal calendar
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedUserForCalendar, setSelectedUserForCalendar] = useState(null);
  const [selectedDayInfo, setSelectedDayInfo] = useState(null);

  const todayStr = (() => {
    const localDate = new Date();
    const offset = localDate.getTimezoneOffset();
    const adjustedDate = new Date(localDate.getTime() - (offset * 60 * 1000));
    return adjustedDate.toISOString().split('T')[0];
  })();

  const [selectedFilterDate, setSelectedFilterDate] = useState(todayStr);

  const currentUser = (() => {
    try {
      const u = sessionStorage.getItem('loggedUser');
      return u ? JSON.parse(u) : null;
    } catch (e) {
      return null;
    }
  })();

  const isAdmin = currentUser && currentUser.status && currentUser.status.toUpperCase() === 'ADMIN';
  const isManager = currentUser && currentUser.status && (currentUser.status.toUpperCase() === 'MANAGER' || currentUser.status.toUpperCase() === 'TEAM LEADER');
  const showAdminView = isAdmin || isManager;

  const fetchUsers = () => {
    setIsLoading(true);
    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => {
        const srvTime = res.headers.get('X-Server-Time');
        if (srvTime) {
          setServerTimeOffset(parseInt(srvTime, 10) - Date.now());
        }
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) {
          setUsers(data);
          
          if (selectedUserForCalendar) {
            const updatedUser = data.find(u => u.id === selectedUserForCalendar.id);
            if (updatedUser) setSelectedUserForCalendar(updatedUser);
          }
        }
        setTimeout(() => {
          setIsLoading(false);
          setLastRefreshed(new Date());
        }, 500);
      })
      .catch(err => {
        console.error('Failed to load users for Active Time:', err);
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchUsers();
    const interval = setInterval(fetchUsers, 15000);
    return () => clearInterval(interval);
  }, []);

  const parseToMinutes = (timeStr) => {
    if (!timeStr) return 0;
    let hours = 0;
    let minutes = 0;
    
    const hrMatch = timeStr.match(/(\d+)\s*h/i);
    if (hrMatch) hours = parseInt(hrMatch[1], 10);
    
    const minMatch = timeStr.match(/(\d+)\s*m/i);
    if (minMatch) minutes = parseInt(minMatch[1], 10);
    
    return (hours * 60) + minutes;
  };

  const formatMinutes = (totalMins) => {
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hours}h ${mins}m`;
  };

  const getTargetPercentage = (timeStr, targetHours = 8) => {
    const minutes = parseToMinutes(timeStr);
    const targetMinutes = targetHours * 60;
    return Math.min(Math.round((minutes / targetMinutes) * 100), 100);
  };

  const now = Date.now() + serverTimeOffset;

  const filteredUsers = users.filter(u => {
    let isVisible = true;
    if (isAdmin) {
      if (selectedManagerFilter && selectedManagerFilter !== 'ALL') {
        const filterIds = subordinateMap[selectedManagerFilter] || [];
        const filterNames = subordinateUsernamesMap[selectedManagerFilter] || [];
        isVisible = u.username === selectedManagerFilter || filterNames.includes(u.username) || filterIds.includes(u.username);
      }
    } else if (isManager) {
      const myIds = subordinateMap[currentUser?.username] || [];
      const myNames = subordinateUsernamesMap[currentUser?.username] || [];
      isVisible = u.username === currentUser?.username || myNames.includes(u.username) || myIds.includes(u.username);
    }
    
    if (!isVisible) return false;

    const q = searchTerm.toLowerCase();
    return (
      u.username.toLowerCase().includes(q) ||
      (u.status && u.status.toLowerCase().includes(q)) ||
      (u.extension && u.extension.toLowerCase().includes(q))
    );
  });

  const myData = users.find(u => u.number === currentUser?.number || u.username === currentUser?.username) || {
    username: currentUser?.username || 'Associate',
    status: currentUser?.status || 'Associate',
    extension: currentUser?.extension || 'N/A',
    activeTime: '0h 0m',
    activeTimeHistory: {}
  };

  const myProgressPercent = getTargetPercentage(myData.activeTime);

  const handlePrevMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setSelectedDayInfo(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setSelectedDayInfo(null);
  };

  const renderCalendar = (userObject) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(<div key={`empty-${i}`} className="p-2 min-h-[44px]"></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const activeSeconds = userObject.activeTimeHistory ? (userObject.activeTimeHistory[dateStr] || 0) : 0;
      const activeMins = Math.round(activeSeconds / 60);

      let activityStyle = 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
      if (activeMins >= 480) activityStyle = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 font-bold';
      else if (activeMins >= 240) activityStyle = 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/40 font-bold';
      else if (activeMins > 0) activityStyle = 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 font-bold';

      const isSelected = selectedDayInfo?.date === dateStr;

      days.push(
        <div 
          key={`day-${day}`} 
          className={`p-2 rounded-xl min-h-[48px] flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 ${activityStyle} ${
            isSelected ? 'ring-2 ring-emerald-500 shadow-sm' : ''
          }`}
          onClick={() => setSelectedDayInfo({
            date: dateStr,
            minutes: activeMins,
            label: `${monthNames[month]} ${day}, ${year}`
          })}
        >
          <span className="text-xs font-bold">{day}</span>
          {activeMins > 0 && (
            <span className="text-[10px] font-mono font-bold mt-0.5">
              {activeMins >= 60 ? `${Math.floor(activeMins / 60)}h` : `${activeMins}m`}
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex flex-col shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <button className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer" onClick={handlePrevMonth}>
            <ChevronLeft size={18} />
          </button>
          <div className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">{monthNames[month]} {year}</div>
          <button className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer" onClick={handleNextMonth}>
            <ChevronRight size={18} />
          </button>
        </div>
        
        <div className="grid grid-cols-7 gap-2 mb-2 text-center">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider py-1">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2 mb-4">
          {days}
        </div>

        {selectedDayInfo ? (
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-slate-900 dark:text-white mb-0.5">{selectedDayInfo.label}</div>
              <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock size={13} className="text-emerald-500" />
                <span>Active: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{formatMinutes(selectedDayInfo.minutes)}</strong></span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Target Progress</span>
              <div className="text-sm font-black text-slate-900 dark:text-white">{Math.min(Math.round((selectedDayInfo.minutes / 480) * 100), 100)}%</div>
            </div>
          </div>
        ) : (
          <div className="p-3 text-center text-xs text-slate-400 dark:text-slate-500 italic">
            Click on any day cell to view working hour details.
          </div>
        )}
      </div>
    );
  };

  const filteredUsersWithActiveMins = filteredUsers.map(u => {
    let mins = 0;
    if (selectedFilterDate === todayStr) {
      mins = parseToMinutes(u.activeTime);
    } else {
      const activeSeconds = u.activeTimeHistory ? (u.activeTimeHistory[selectedFilterDate] || 0) : 0;
      mins = Math.round(activeSeconds / 60);
    }
    return mins;
  });
  
  const totalActiveMinutesFiltered = filteredUsersWithActiveMins.reduce((sum, mins) => sum + mins, 0);
  const activeNodesCount = filteredUsersWithActiveMins.filter(mins => mins > 0).length;
  const averageActiveMinutesFiltered = activeNodesCount > 0 ? Math.round(totalActiveMinutesFiltered / activeNodesCount) : 0;

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-slate-900 dark:text-white font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Clock size={36} className="text-emerald-500" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              SYSTEM ACTIVE TELEMETRY
            </h1>
            <div className="text-[10px] font-extrabold tracking-[2px] text-slate-500 dark:text-slate-400 uppercase mt-1">
              DAILY SESSION DURATIONS & CALENDAR LANDSCAPES
            </div>
          </div>
        </div>
        <button 
          className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-2 cursor-pointer self-start sm:self-auto transition-colors disabled:opacity-50" 
          onClick={fetchUsers} 
          disabled={isLoading}
        >
          <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          <span>REFRESH</span>
        </button>
      </div>

      {showAdminView ? (
        <>
          {/* Stats Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
                <Users size={18} />
                <span>{selectedFilterDate === todayStr ? 'ONLINE NODES' : 'ACTIVE NODES'}</span>
              </div>
              <div className="text-3xl font-black text-slate-900 dark:text-white my-1">
                {selectedFilterDate === todayStr 
                  ? filteredUsers.filter(u => u.lastActive && (now - u.lastActive < 60000)).length
                  : filteredUsersWithActiveMins.filter(mins => mins > 0).length} 
                <span className="text-sm font-normal text-slate-400 ml-1">/ {filteredUsers.length}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {selectedFilterDate === todayStr ? 'Active in the last 60 seconds' : 'Logged active time on selected date'}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
                <TrendingUp size={18} />
                <span>CUMULATIVE ACTIVE TIME</span>
              </div>
              <div className="text-3xl font-black text-slate-900 dark:text-white my-1">
                {formatMinutes(totalActiveMinutesFiltered)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Total duration logged across network
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2">
                <Target size={18} />
                <span>AVERAGE ACTIVE TIME</span>
              </div>
              <div className="text-3xl font-black text-slate-900 dark:text-white my-1">
                {formatMinutes(averageActiveMinutesFiltered)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Average daily duration per node
              </div>
            </div>
          </div>

          {/* Filtering and Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-8">
            <div className="relative flex-1 sm:max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search nodes by agent name, role, extension..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-11 pl-10 pr-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
            
            <div className="relative">
              <input
                type="date"
                value={selectedFilterDate}
                onChange={(e) => setSelectedFilterDate(e.target.value)}
                max={todayStr}
                className="h-11 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>
          </div>

          {/* Nodes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredUsers.map(user => {
              const isOnline = user.lastActive && (now - user.lastActive < 60000);
              const activeSecondsForDate = user.activeTimeHistory ? (user.activeTimeHistory[selectedFilterDate] || 0) : 0;
              const activeMinsForDate = Math.round(activeSecondsForDate / 60);
              const formattedActiveTime = formatMinutes(activeMinsForDate);
              const progress = Math.min(Math.round((activeMinsForDate / 480) * 100), 100);

              return (
                <div key={user.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 transition-all duration-200">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-sm font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                          {(user.username || user.name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.username || user.name || 'User'}</div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">EXT: {user.extension || 'N/A'}</div>
                        </div>
                      </div>
                      <div className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                        isOnline ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}>
                        {isOnline ? 'ONLINE' : 'OFFLINE'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 mb-4">
                      <div className="text-[9px] font-black tracking-widest text-slate-500 dark:text-slate-400 uppercase mb-1">ROLE</div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{user.status || 'USER'}</div>
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-500 dark:text-slate-400">DAILY TARGET</span>
                        <span className="text-slate-900 dark:text-white">{formattedActiveTime} / 8h</span>
                      </div>
                      <div className="h-2 bg-emerald-500/20 dark:bg-emerald-950/60 border border-emerald-500/30 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full transition-all" 
                          style={{ 
                            width: `${progress}%`, 
                            backgroundColor: progress >= 100 ? '#10b981' : progress >= 50 ? '#f59e0b' : '#3b82f6' 
                          }}
                        ></div>
                      </div>
                      <div className="text-right text-[11px] font-bold text-slate-500 dark:text-slate-400">{progress}% Complete</div>
                    </div>
                  </div>

                  <button 
                    className="w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                    onClick={() => setSelectedUserForCalendar(user)}
                  >
                    <CalendarIcon size={14} />
                    <span>VIEW CALENDAR</span>
                  </button>
                </div>
              );
            })}
            {filteredUsers.length === 0 && (
              <div className="col-span-full text-center p-12 bg-[var(--bg-surface,#111827)] rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No active session telemetry found matching filters.
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-lg">
                {(myData.username || myData.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{myData.username || myData.name}</h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{myData.status}</span>
                  <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold">EXT: {myData.extension}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>SESSION ACTIVE</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
              <div className="relative w-44 h-44 mb-6">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle className="text-slate-200 dark:text-slate-800" strokeWidth="8" stroke="currentColor" fill="transparent" cx="50" cy="50" r="40" />
                  <circle 
                    className="text-emerald-500 transition-all duration-500" 
                    strokeWidth="8" 
                    strokeDasharray="251.2"
                    strokeDashoffset={251.2 - (251.2 * myProgressPercent) / 100}
                    strokeLinecap="round" 
                    stroke="currentColor" 
                    fill="transparent" 
                    cx="50" 
                    cy="50" 
                    r="40" 
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-black text-[var(--text-primary)]">{myProgressPercent}%</span>
                  <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mt-0.5">OF GOAL</span>
                </div>
              </div>

              <div className="w-full space-y-3">
                <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-between">
                  <span className="text-xs text-[var(--text-secondary)] font-bold uppercase">LOGGED TODAY</span>
                  <span className="text-sm font-black text-[var(--text-primary)]">{myData.activeTime || '0h 0m'}</span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-between">
                  <span className="text-xs text-[var(--text-secondary)] font-bold uppercase">DAILY TARGET</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">8 Hours 00 Mins</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider mb-4 flex items-center gap-2">
                <CalendarIcon size={16} className="text-emerald-500" /> PERSONAL ATTENDANCE CALENDAR
              </h3>
              {renderCalendar(myData)}
            </div>
          </div>
        </div>
      )}

      {/* Admin Modal for User Calendar */}
      {selectedUserForCalendar && (() => {
        const selectedUserProgress = getTargetPercentage(selectedUserForCalendar.activeTime);
        return (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => { setSelectedUserForCalendar(null); setSelectedDayInfo(null); }}
          >
            <div 
              className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <CalendarIcon size={22} className="text-emerald-500" />
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">{selectedUserForCalendar.username || selectedUserForCalendar.name} - Attendance History</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">ROLE: {selectedUserForCalendar.status || 'ASSOCIATE'} • EXTENSION: {selectedUserForCalendar.extension || 'N/A'}</p>
                  </div>
                </div>
                <button 
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  onClick={() => { setSelectedUserForCalendar(null); setSelectedDayInfo(null); }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                    <div className="relative w-36 h-36 mb-4">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                        <circle className="text-slate-200 dark:text-slate-800" strokeWidth="8" stroke="currentColor" fill="transparent" cx="50" cy="50" r="40" />
                        <circle 
                          className="text-emerald-500 transition-all duration-500" 
                          strokeWidth="8" 
                          strokeDasharray="251.2"
                          strokeDashoffset={251.2 - (251.2 * selectedUserProgress) / 100}
                          strokeLinecap="round" 
                          stroke="currentColor" 
                          fill="transparent" 
                          cx="50" 
                          cy="50" 
                          r="40" 
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-2xl font-black text-slate-900 dark:text-white">{selectedUserProgress}%</span>
                        <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">OF GOAL</span>
                      </div>
                    </div>
                    <div className="w-full text-center p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">LOGGED TODAY</div>
                      <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">{selectedUserForCalendar.activeTime || '0h 0m'}</div>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    {renderCalendar(selectedUserForCalendar)}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-md bg-emerald-600/40 border border-emerald-500/50"></span> <span>Full Shift (8h+)</span></div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-md bg-amber-600/30 border border-amber-500/40"></span> <span>Half Shift (4h-8h)</span></div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-md bg-blue-600/25 border border-blue-500/30"></span> <span>Minimal (&lt;4h)</span></div>
                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-md bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"></span> <span>No Activity</span></div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default ActiveTime;
