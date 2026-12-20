import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users as UsersIcon, Settings as SettingsIcon, Shield, Phone, Target, Clock, Gift, ShoppingCart, FileText, CheckCircle, Activity, BarChart, Monitor, PieChart, Inbox, MessageSquare, Mic, PhoneIncoming, Ban, Terminal, MessageCircle, Zap, TrendingUp, CreditCard, Plug, Brain, Mail, Sheet, Radio, Database, X } from 'lucide-react';
import { INITIAL_ROLES } from '../config/roles';

const Sidebar = ({ onLogout, loggedUser, isOpen, onClose }) => {
  const currentUser = loggedUser || (() => {
    const userStr = sessionStorage.getItem('loggedUser');
    return userStr ? JSON.parse(userStr) : null;
  })();
  const isAdmin = currentUser && currentUser.status && currentUser.status.toUpperCase() === 'ADMIN';

  const [systemRoles, setSystemRoles] = useState(() => {
    const cached = localStorage.getItem('systemRoles');
    return cached ? JSON.parse(cached) : INITIAL_ROLES;
  });

  const [crmSettings, setCrmSettings] = useState(() => {
    const cached = localStorage.getItem('crmSettings');
    return cached ? JSON.parse(cached) : { companyName: 'DEMO', logoText: 'A', subtitle: 'COMMAND CENTER', userSubtitle: 'NETWORK ASSOCIATE' };
  });

  useEffect(() => {
    const updateSettings = () => {
      const cached = localStorage.getItem('crmSettings');
      if (cached) {
        try {
          setCrmSettings(JSON.parse(cached));
        } catch (e) {}
      }
    };
    window.addEventListener('crmSettingsUpdated', updateSettings);
    return () => window.removeEventListener('crmSettingsUpdated', updateSettings);
  }, []);

  useEffect(() => {
    const loadRoles = () => {
      fetch('/api/roles')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            setSystemRoles(data);
            localStorage.setItem('systemRoles', JSON.stringify(data));
          }
        })
        .catch(() => {});
    };
    loadRoles();
    const interval = setInterval(loadRoles, 10000);
    window.addEventListener('systemRolesUpdated', loadRoles);
    return () => {
      clearInterval(interval);
      window.removeEventListener('systemRolesUpdated', loadRoles);
    };
  }, []);

  const userRole = currentUser ? (currentUser.role || currentUser.status) : null;
  const roleData = systemRoles.find(r => {
    if (!r.title || !userRole) return false;
    const titleNorm = r.title.trim().toLowerCase();
    const idNorm = (r.id || '').trim().toLowerCase();
    const userRoleNorm = userRole.trim().toLowerCase();
    return titleNorm === userRoleNorm || idNorm === userRoleNorm || userRoleNorm.startsWith(titleNorm) || titleNorm.startsWith(userRoleNorm);
  }) || {};
  const userModules = roleData.modules || [];

  const hasModule = (moduleName) => {
    if (isAdmin) return true;
    return userModules.some(m => m.trim().toUpperCase() === moduleName.trim().toUpperCase());
  };

  const [activeTooltip, setActiveTooltip] = useState(null);

  const showTooltip = (text, e) => {
    if (isOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setActiveTooltip({
      text,
      top: rect.top + rect.height / 2
    });
  };

  const hideTooltip = () => {
    setActiveTooltip(null);
  };

  useEffect(() => {
    if (isOpen) setActiveTooltip(null);
  }, [isOpen]);

  const showAdminSection = isAdmin || 
    hasModule('ADMIN CONTROL') || 
    hasModule('HRM') || 
    hasModule('MIS') || 
    hasModule('REPORTS');
  const showCommsSection = isAdmin || hasModule('MAILBOX') || hasModule('MISSED CALLS') || hasModule('VOICE BOX') || hasModule('MONITORING');
  const showSystemSection = isAdmin || hasModule('LOGS') || hasModule('BLACKLIST') || hasModule('POLICIES') || hasModule('DETAILS');

  const getNavLinkClass = ({ isActive }) => {
    if (!isOpen) {
      return `flex items-center justify-center w-11 h-11 mx-auto rounded-xl border transition-all duration-200 group relative ${
        isActive
          ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
          : 'text-[var(--text-secondary)] border-transparent hover:bg-[var(--border-color)] hover:text-[var(--text-primary)]'
      }`;
    }
    return `flex items-center gap-2.5 px-3 py-2 rounded-full border transition-all duration-200 font-extrabold text-[0.70rem] uppercase tracking-wider ${
      isActive
        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500 relative after:content-[""] after:absolute after:right-3 after:top-1/2 after:-translate-y-1/2 after:w-1.5 after:h-1.5 after:bg-emerald-500 after:rounded-full'
        : 'text-[var(--text-secondary)] border-transparent hover:bg-[var(--border-color)] hover:text-[var(--text-primary)]'
    }`;
  };

  const renderSectionHeader = (title) => {
    if (!isOpen) {
      return <div className="my-1 border-t border-[var(--border-color)]/60 w-8 mx-auto" />;
    }
    const isFirst = title.toLowerCase().includes('core');
    return (
      <div className={`text-[0.62rem] font-black text-[var(--text-secondary)] px-3 tracking-widest uppercase ${
        isFirst ? 'pt-1 pb-1 mt-0.5' : 'pt-1.5 pb-1 mt-1'
      }`}>
        {title}
      </div>
    );
  };

  const renderNavItem = (to, title, Icon, isVisible = true) => {
    if (!isVisible) return null;
    return (
      <li key={to}>
        <NavLink 
          to={to} 
          className={getNavLinkClass} 
          title={isOpen ? title : ''}
          onMouseEnter={(e) => showTooltip(title, e)}
          onMouseLeave={hideTooltip}
        >
          <Icon size={20} className="shrink-0" />
          {isOpen && <span>{title}</span>}
        </NavLink>
      </li>
    );
  };

  return (
    <>
      {/* Backdrop for mobile & minimized screens */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Floating Tooltip when sidebar is collapsed */}
      {!isOpen && activeTooltip && (
        <div 
          className="fixed left-[76px] -translate-y-1/2 z-[9999] pointer-events-none px-3 py-1.5 rounded-lg bg-white/95 dark:bg-[#111827]/95 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 text-[0.72rem] font-black uppercase tracking-wider shadow-[0_10px_25px_-5px_rgba(15,23,42,0.15),0_0_15px_rgba(16,185,129,0.15)] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.5),0_0_15px_rgba(16,185,129,0.2)] backdrop-blur-md flex items-center gap-1.5 animate-in fade-in zoom-in-95 duration-100"
          style={{ top: activeTooltip.top }}
        >
          <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-white dark:bg-[#111827] border-l border-b border-emerald-500/40 rotate-45" />
          <span className="relative z-10 drop-shadow-sm">{activeTooltip.text}</span>
        </div>
      )}

      <aside 
        className={`${isOpen ? 'w-[220px] translate-x-0' : 'w-[72px] -translate-x-full lg:translate-x-0'} bg-[var(--bg-secondary)] border-r border-[var(--border-color)] flex flex-col h-screen fixed left-0 top-0 z-40 transition-all duration-300 ease-in-out shadow-2xl lg:shadow-none`}
        onMouseLeave={hideTooltip}
      >
        <div className={`border-b border-[var(--border-color)] transition-all duration-300 ${isOpen ? 'px-3.5 py-3' : 'px-2 py-3 flex justify-center'}`}>
          <div className="flex items-center justify-between">
            <NavLink 
              to="/" 
              style={{ textDecoration: 'none' }} 
              title={isOpen ? (crmSettings.companyName || 'DEMO') : ''}
              onMouseEnter={(e) => showTooltip(crmSettings.companyName || 'DEMO', e)}
              onMouseLeave={hideTooltip}
              onClick={() => { if (window.innerWidth < 1024 && onClose) onClose(); }}
            >
              <div className={`flex items-center ${isOpen ? 'gap-2.5' : 'justify-center'}`}>
                <div className="w-10 h-10 min-w-10 shrink-0 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-md shadow-emerald-500/25 select-none overflow-hidden transition-transform hover:scale-105">
                  {crmSettings.logoImage && crmSettings.logoImage !== '/hero.png?v=2' && crmSettings.logoImage !== '/hero.png?v=3' ? (
                    <img src={crmSettings.logoImage} alt="Logo" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                  ) : (
                    <span className="text-white font-black text-2xl leading-none drop-shadow-sm">
                      {crmSettings.logoText || 'A'}
                    </span>
                  )}
                </div>
                {isOpen && (
                  <div className="flex flex-col min-w-0">
                    <h2 className="text-lg font-black text-[var(--text-primary)] m-0 tracking-wider leading-snug truncate">
                      {crmSettings.companyName || 'DEMO'}
                    </h2>
                    <span className="text-[0.62rem] font-bold text-emerald-600 dark:text-emerald-400 tracking-widest uppercase truncate mt-0.5">
                      {isAdmin ? (crmSettings.subtitle || 'COMMAND CENTER') : (crmSettings.userSubtitle || 'NETWORK ASSOCIATE')}
                    </span>
                  </div>
                )}
              </div>
            </NavLink>
            {isOpen && (
              <button
                className="lg:hidden p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg hover:bg-slate-500/10 transition-colors ml-auto cursor-pointer"
                onClick={onClose}
                title="Close Sidebar"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        <nav 
          className={`${isOpen ? 'px-3 py-2' : 'px-2 py-2'} flex-1 overflow-y-auto overflow-x-hidden`}
          onScroll={hideTooltip}
          onClick={(e) => {
            hideTooltip();
            if (window.innerWidth < 1024 && e.target.closest('a') && onClose) {
              onClose();
            }
          }}
        >
        <ul className="flex flex-col gap-1 list-none p-0 m-0">
          {/* Core Operations */}
          <li>{renderSectionHeader('Core Operations')}</li>
          {renderNavItem('/', 'Dashboard', LayoutDashboard)}
          {renderNavItem('/contacts', 'Leads', UsersIcon, hasModule('LEADS'))}
          {renderNavItem('/status', 'Status', CheckCircle, hasModule('STATUS'))}
          {renderNavItem('/followup', 'Follow Up', Clock, hasModule('FOLLOW UPS'))}
          {renderNavItem('/freetrial', 'Free Trial', Activity, hasModule('FREE TRIALS'))}
          {renderNavItem('/salesorder', 'Sales Order', ShoppingCart, hasModule('SALES ORDERS'))}

          {/* Communications */}
          {showCommsSection && (
            <>
              <li>{renderSectionHeader('Communications')}</li>
              {renderNavItem('/inbox', 'Inbox', Inbox, hasModule('MAILBOX'))}
              {renderNavItem('/sms-box', 'SMS Box', MessageSquare, hasModule('SMS BOX'))}
              {renderNavItem('/live-call', 'Live Call', Radio, hasModule('LIVE CALL') || hasModule('LIVE CALLS') || hasModule('MONITORING'))}
              {renderNavItem('/incoming-call', 'Missed Calls', PhoneIncoming, hasModule('MISSED CALLS'))}
              {renderNavItem('/voice-box', 'Voice Box', Mic, hasModule('VOICE BOX'))}
              {renderNavItem('/monitoring', 'Monitoring', Monitor, hasModule('MONITORING'))}
            </>
          )}

          {/* Administrative */}
          {showAdminSection && (
            <>
              <li>{renderSectionHeader('Administrative')}</li>
              {renderNavItem('/hrm', 'HRM', UsersIcon, hasModule('HRM'))}
              {renderNavItem('/mis-reports', 'MIS Reports', BarChart, hasModule('MIS'))}
              {renderNavItem('/reports', 'Reports', PieChart, hasModule('REPORTS'))}
            </>
          )}

          {/* System & Utility */}
          {showSystemSection && (
            <>
              <li>{renderSectionHeader('System & Utility')}</li>
              {renderNavItem('/logs', 'System Logs', Activity, hasModule('LOGS'))}
              {renderNavItem('/blacklist', 'Blacklist', Ban, hasModule('BLACKLIST'))}
              {renderNavItem('/policies', 'Policies', Shield, hasModule('POLICIES'))}
              {renderNavItem('/active-time', 'Active Time', Clock, hasModule('ACTIVE TIME'))}
              <li className="h-2"></li>
            </>
          )}
        </ul>
      </nav>
    </aside>
    </>
  );
};

export default Sidebar;
