import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Zap, Clock, CreditCard, ArrowLeft } from 'lucide-react';

const GlobalSubHeader = ({ selectedManagerFilter, setSelectedManagerFilter, managers, globalTeams = [], subordinateMap = {}, subordinateUsernamesMap = {} }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [badgeCounts, setBadgeCounts] = useState({ freeTrial: 0, followUp: 0, pendingSo: 0 });
  
  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const isAdmin = currentUser && (currentUser.username === 'admin' || currentUser.username === 'Admin' || currentUser.status === 'Admin');

  const isDashboard = location.pathname === '/' || location.pathname === '/dashboard';

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/' || path === '/dashboard') return 'Overview';
    if (path === '/contacts') return 'Leads';
    if (path === '/mis-reports') return 'MIS Reports';
    if (path === '/control-terminal') return 'Settings';
    
    const name = path.replace('/', '').split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
    
    return name || 'Overview';
  };

  const fetchBadgeCounts = () => {
    Promise.all([
      fetch('/api/contacts').then(res => res.json()),
      fetch('/api/users').then(res => res.json())
    ])
    .then(([contactsData, usersData]) => {
      let freeTrial = 0;
      let followUp = 0;
      let pendingSo = 0;
      
      const userStr = sessionStorage.getItem('loggedUser');
      const currentUser = userStr ? JSON.parse(userStr) : null;
      const username = currentUser ? currentUser.username : 'unknown';
      const isAdmin = currentUser && (currentUser.username === 'admin' || currentUser.username === 'Admin' || currentUser.status === 'Admin');

      const mySubordinateIds = subordinateMap[username] || [];
      const mySubordinateUsernames = subordinateUsernamesMap[username] || [];

      contactsData.forEach(contact => {
        const isAssignedToMe = (contact.assignedTo && username && contact.assignedTo.toLowerCase() === username.toLowerCase()) || 
                               (contact.assignedTo && currentUser?.name && contact.assignedTo.toLowerCase() === currentUser.name.toLowerCase());
        const isUpdatedByMe = (contact.statusUpdatedBy && username && contact.statusUpdatedBy.toLowerCase() === username.toLowerCase()) || 
                              (contact.statusUpdatedBy && currentUser?.name && contact.statusUpdatedBy.toLowerCase() === currentUser.name.toLowerCase());
        const isSubordinate = mySubordinateUsernames.includes(contact.assignedTo) || mySubordinateIds.includes(contact.assignedTo);
        
        const isMineOrMySubordinate = isAssignedToMe || isUpdatedByMe || isSubordinate;
        
        if (!isAdmin && !isMineOrMySubordinate) return;
        
        if (isAdmin && selectedManagerFilter && selectedManagerFilter !== 'ALL') {
          const filterSubordinateUsernames = (subordinateUsernamesMap[selectedManagerFilter] || []).map(u => String(u).trim().toUpperCase());
          const filterSubordinateIds = (subordinateMap[selectedManagerFilter] || []).map(id => String(id).trim().toUpperCase());
          const assignedNorm = String(contact.assignedTo || '').trim().toUpperCase();
          const managerNorm = String(selectedManagerFilter).trim().toUpperCase();
          if (
            assignedNorm !== managerNorm && 
            !filterSubordinateUsernames.includes(assignedNorm) && 
            !filterSubordinateIds.includes(assignedNorm)
          ) return;
        }

        if (contact.status === 'FREE TRIAL') freeTrial++;
        if (contact.status === 'FOLLOW UP') followUp++;
        if (contact.status === 'SALES ORDER' && (!contact.approvalStatus || contact.approvalStatus === 'PENDING')) pendingSo++;
      });
      
      setBadgeCounts({ freeTrial, followUp, pendingSo });
    })
    .catch(err => console.error('Failed to fetch counts for global sub-header', err));
  };

  useEffect(() => {
    fetchBadgeCounts();

    window.addEventListener('contactsUpdated', fetchBadgeCounts);
    return () => {
      window.removeEventListener('contactsUpdated', fetchBadgeCounts);
    };
  }, [selectedManagerFilter]);

  return (
    <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 sm:py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] overflow-x-auto scrollbar-none gap-3">
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {!isDashboard && (
          <button 
            className="w-8 h-8 border border-[var(--border-color)] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-secondary)] transition-colors cursor-pointer shrink-0" 
            onClick={() => navigate(-1)} 
            title="Go Back"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] m-0 truncate">{getPageTitle()}</h2>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div 
          className="flex items-center bg-slate-100 dark:bg-black/20 border border-[var(--border-color)] rounded-full py-1 pr-3 pl-1 gap-1.5 sm:gap-2 text-[9px] sm:text-[10px] font-extrabold tracking-wide text-[var(--text-secondary)] hover:bg-emerald-500/15 hover:border-emerald-500/40 transition-all cursor-pointer shrink-0" 
          onClick={() => navigate('/freetrial')}
        >
          <div className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Zap size={13} />
          </div>
          <span>FREE TRIAL: <strong className="text-emerald-600 dark:text-emerald-400 ml-0.5 sm:ml-1 font-black">{badgeCounts.freeTrial}</strong></span>
        </div>

        <div 
          className="flex items-center bg-slate-100 dark:bg-black/20 border border-[var(--border-color)] rounded-full py-1 pr-3 pl-1 gap-1.5 sm:gap-2 text-[9px] sm:text-[10px] font-extrabold tracking-wide text-[var(--text-secondary)] hover:bg-blue-500/15 hover:border-blue-500/40 transition-all cursor-pointer shrink-0" 
          onClick={() => navigate('/followup')}
        >
          <div className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
            <Clock size={13} />
          </div>
          <span>FOLLOW UP: <strong className="text-blue-600 dark:text-blue-400 ml-0.5 sm:ml-1 font-black">{badgeCounts.followUp}</strong></span>
        </div>

        <div 
          className="flex items-center bg-slate-100 dark:bg-black/20 border border-[var(--border-color)] rounded-full py-1 pr-3 pl-1 gap-1.5 sm:gap-2 text-[9px] sm:text-[10px] font-extrabold tracking-wide text-[var(--text-secondary)] hover:bg-amber-500/15 hover:border-amber-500/40 transition-all cursor-pointer shrink-0" 
          onClick={() => navigate('/salesorder')}
        >
          <div className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <CreditCard size={13} />
          </div>
          <span>PENDING SO: <strong className="text-amber-600 dark:text-amber-400 ml-0.5 sm:ml-1 font-black">{badgeCounts.pendingSo}</strong></span>
        </div>
        
        {(() => {
          const role = (currentUser?.status || currentUser?.role || '').trim().toUpperCase();
          const isSupervisor = isAdmin || role === 'MANAGER' || role === 'ASSISTANT MANAGER' || role === 'JR. ASSISTANT MANAGER' || role === 'TEAM LEADER' || role === 'TL' || role.includes('LEADER');
          if (!isSupervisor) return null;
          return (
            <select 
              className="bg-slate-100 dark:bg-black/20 text-[var(--text-primary)] border border-[var(--border-color)] rounded-full py-1.5 pl-3 sm:pl-4 pr-7 sm:pr-8 text-[10px] sm:text-[11px] font-bold cursor-pointer outline-none min-w-[120px] appearance-none shrink-0" 
              value={selectedManagerFilter} 
              onChange={(e) => setSelectedManagerFilter(e.target.value)}
            >
              <option value="ALL">{isAdmin ? '-- SELECT MANAGER / TL --' : '-- SELECT MEMBER --'}</option>
              {isAdmin ? (
                managers.map(m => (
                  <option key={m.username} value={m.username}>{m.username.toUpperCase()} ({m.role.toUpperCase()})</option>
                ))
              ) : (
                (subordinateUsernamesMap[currentUser?.username] || []).map(uname => (
                  <option key={uname} value={uname}>{uname.toUpperCase()}</option>
                ))
              )}
            </select>
          );
        })()}
      </div>
    </div>
  );
};

export default GlobalSubHeader;
