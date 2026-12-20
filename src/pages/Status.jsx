import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import Pagination from '../components/Pagination';
import { Search, Calendar, Phone, MoreHorizontal, ArrowLeft, CheckCircle, Edit, CreditCard, Activity, Trash2, ChevronDown, Download, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import sipService from '../services/sipService';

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
    <div ref={dropdownRef} style={{ position: 'relative', width: '200px', display: 'inline-block' }}>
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

const STATUS_LIST = [
  "INTERESTED", "FREE TRIAL", "ACCOUNT OPEN", "FOLLOW UP", "CALL BACK", "NPC", "VOICE MAIL",
  "SWITCH OFF", "BUSY TONE", "NOT REACHABLE", "NOT INTERESTED", "DND", 
  "CALL CUT", "FOLLOW UP EXPIRED", "FREE TRIAL EXPIRED"
];

const Status = () => {
  const [contacts, setContacts] = useState([]);
  const [activeStatus, setActiveStatus] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [activeDropdown, setActiveDropdown] = useState(null);
  const [selectingStatusFor, setSelectingStatusFor] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [allUsers, setAllUsers] = useState([]);
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const navigate = useNavigate();
  const { loggedUser: contextUser, selectedManagerFilter, setSelectedManagerFilter, managers, subordinateMap = {}, subordinateUsernamesMap = {} } = useOutletContext() || {};
  const loggedUser = contextUser || (() => { try { return JSON.parse(sessionStorage.getItem('loggedUser')); } catch(e) { return null; } })();
  const isAdmin = Boolean(loggedUser && (
    (loggedUser.username || '').toLowerCase() === 'admin' ||
    (loggedUser.role || '').toLowerCase() === 'admin' ||
    (loggedUser.status || '').toUpperCase() === 'ADMIN'
  ));
  const username = loggedUser?.username;

  // Only admin or the allocated user can edit a lead
  const canEdit = (contact) => {
    if (isAdmin) return true;
    if (!contact.assignedTo) return true; // unassigned
    return username && contact.assignedTo.trim().toLowerCase() === username.trim().toLowerCase();
  };

  const fetchStatusContacts = () => {
    fetch('/api/contacts')
      .then(res => res.json())
      .then(data => setContacts(data))
      .catch(err => console.error('Failed to fetch contacts:', err));
  };

  useEffect(() => {
    fetchStatusContacts();
    
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setAllUsers(data);
      })
      .catch(err => console.error('Failed to fetch users:', err));
    
    const handleContactsUpdated = () => {
      fetchStatusContacts();
    };
    window.addEventListener('contactsUpdated', handleContactsUpdated);
    return () => window.removeEventListener('contactsUpdated', handleContactsUpdated);
  }, []);

  const handleDelete = (id) => {
    fetch(`/api/contacts/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          fetchStatusContacts();
          window.dispatchEvent(new Event('contactsUpdated'));
        }
      })
      .catch(err => console.error("Failed to delete contact:", err));
    setActiveDropdown(null);
  };

  const handleStatusChange = (id, newStatus) => {
    const contact = contacts.find(c => String(c.id) === String(id));
    const now = new Date().toISOString();
    const todayDate = now.split('T')[0];
    const nextWeekDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const updater = loggedUser?.name || loggedUser?.username || username || 'System';

    const patch = {
      status: newStatus,
      statusUpdatedBy: updater,
      updatedAt: now
    };

    if (newStatus === 'FREE TRIAL') {
      patch.executionDate = contact?.executionDate || todayDate;
      patch.expirationDate = contact?.expirationDate || nextWeekDate;
      patch.trialCreatedBy = contact?.trialCreatedBy || updater;
    } else if (newStatus === 'FOLLOW UP') {
      patch.followUpDate = contact?.followUpDate || todayDate;
      patch.followUpCreatedBy = contact?.followUpCreatedBy || updater;
    }

    const updatedContacts = contacts.map(c => String(c.id) === String(id) ? { ...c, ...patch } : c);
    setContacts(updatedContacts);

    fetch(`/api/contacts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    }).then(() => {
      fetchStatusContacts();
      window.dispatchEvent(new Event('contactsUpdated'));
    }).catch(err => {
      console.error('Failed to update status:', err);
    });
    setActiveDropdown(null);
    setSelectingStatusFor(null);
  };

  const handleDialContact = async (phoneNumber) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach(track => track.stop());
      await sipService.dial(phoneNumber);
    } catch (err) {
      console.error("Mic or Dial error:", err);
      alert("Failed to access microphone or dial. Check settings.");
    }
  };

  const getLocalToday = () => {
    const d = new Date();
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
  };

  const handleSetToday = () => {
    const today = getLocalToday();
    setStartDate(today);
    setEndDate(today);
  };

  const handleSetAll = () => {
    setStartDate('');
    setEndDate('');
  };

  const isTodayActive = startDate === getLocalToday() && endDate === getLocalToday();
  const isAllTimeActive = !startDate && !endDate;

  const btnActiveStyle = { height: '42px', padding: '0 16px', background: 'rgba(19, 183, 130, 0.15)', color: '#059669', border: '1px solid rgba(19, 183, 130, 0.4)', borderRadius: '12px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' };
  const btnInactiveStyle = { height: '42px', padding: '0 16px', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' };

  const mySubordinateIds = username ? (subordinateMap[username] || []) : [];
  const mySubordinateUsernames = username ? (subordinateUsernamesMap[username] || []) : [];
  const hasSubordinates = mySubordinateUsernames.length > 0;

  const name = loggedUser?.name;

  let baseContacts = isAdmin 
    ? contacts 
    : contacts.filter(c => {
        const isAssignedToMe = (c.assignedTo && username && c.assignedTo.toLowerCase() === username.toLowerCase()) || 
                               (c.assignedTo && name && c.assignedTo.toLowerCase() === name.toLowerCase());
        const isUpdatedByMe = (c.statusUpdatedBy && username && c.statusUpdatedBy.toLowerCase() === username.toLowerCase()) || 
                              (c.statusUpdatedBy && name && c.statusUpdatedBy.toLowerCase() === name.toLowerCase());
        const isSubordinate = mySubordinateUsernames.includes(c.assignedTo) || mySubordinateIds.includes(c.assignedTo);
        
        return isAssignedToMe || isUpdatedByMe || isSubordinate;
      });
  
  if (selectedManagerFilter && selectedManagerFilter !== 'ALL') {
    const selectedUserObj = allUsers.find(u => u.username === selectedManagerFilter);
    const selectedUserName = selectedUserObj ? selectedUserObj.name : null;
    const filterSubordinateUsernames = subordinateUsernamesMap[selectedManagerFilter] || [];
    const filterSubordinateIds = subordinateMap[selectedManagerFilter] || [];
    
    baseContacts = baseContacts.filter(c => {
      const isAssignedToTarget = (c.assignedTo && c.assignedTo.toLowerCase() === selectedManagerFilter.toLowerCase()) ||
                                 (selectedUserName && c.assignedTo && c.assignedTo.toLowerCase() === selectedUserName.toLowerCase());
      const isUpdatedByTarget = (c.statusUpdatedBy && c.statusUpdatedBy.toLowerCase() === selectedManagerFilter.toLowerCase()) ||
                                (selectedUserName && c.statusUpdatedBy && c.statusUpdatedBy.toLowerCase() === selectedUserName.toLowerCase());
      
      const isSub = filterSubordinateUsernames.includes(c.assignedTo) || filterSubordinateIds.includes(c.assignedTo);
      const includeSubordinates = isAdmin || (selectedManagerFilter !== username);
                                
      return isAssignedToTarget || 
             isUpdatedByTarget ||
             (includeSubordinates && isSub);
    });
  }

  const visibleContacts = baseContacts.filter(c => {
    if (!startDate && !endDate) return true;
    
    // Convert contact date to local YYYY-MM-DD string to prevent timezone offset bugs
    const d = new Date(c.updatedAt || c.id);
    const offset = d.getTimezoneOffset() * 60000;
    const contactDateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
    
    let pass = true;
    
    if (startDate) {
      pass = pass && contactDateStr >= startDate;
    }
    if (endDate) {
      pass = pass && contactDateStr <= endDate;
    }
    return pass;
  });

  const filteredContacts = visibleContacts.filter(c => {
    if (c.status !== activeStatus) return false;
    if (localSearchTerm) {
      const q = localSearchTerm.toLowerCase();
      const nameMatch = c.name && c.name.toLowerCase().includes(q);
      const phoneMatch = c.phone && c.phone.toLowerCase().includes(q);
      const locationMatch = c.location && c.location.toLowerCase().includes(q);
      const creatorMatch = (c.statusUpdatedBy || c.assignedTo || 'Unassigned').toLowerCase().includes(q);
      return nameMatch || phoneMatch || locationMatch || creatorMatch;
    }
    return true;
  });
  const totalCount = filteredContacts.length;
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredContacts.slice(indexOfFirstRecord, indexOfLastRecord);

  const handleExportExcel = (contactsToExport = visibleContacts, statusContext = null) => {
    const list = Array.isArray(contactsToExport) ? contactsToExport : [];
    if (list.length === 0) {
      alert("No leads found to export for the selected filter.");
      return;
    }

    // 1. Prepare Status Disposition Summary Sheet
    const summaryRows = STATUS_LIST.map((stat, idx) => {
      const cnt = list.filter(c => c.status === stat).length;
      const pct = list.length > 0 ? ((cnt / list.length) * 100).toFixed(1) + '%' : '0%';
      return {
        'S.NO': idx + 1,
        'DISPOSITION STATUS': stat,
        'TOTAL LEADS': cnt,
        'SHARE %': pct
      };
    });

    summaryRows.push({
      'S.NO': '',
      'DISPOSITION STATUS': 'TOTAL LEADS',
      'TOTAL LEADS': list.length,
      'SHARE %': '100%'
    });

    // 2. Prepare Detailed Leads Database Sheet
    const leadRows = list.map((c, idx) => {
      const d = c.updatedAt || c.id;
      let dateFormatted = '-';
      if (d) {
        try {
          const dt = new Date(d);
          if (!isNaN(dt.getTime())) dateFormatted = dt.toLocaleDateString();
        } catch(e) {}
      }

      return {
        'S.NO': idx + 1,
        'LEAD ID': c.id || '-',
        'PROSPECT NAME': c.name || '-',
        'MOBILE NUMBER': c.phone || '-',
        'LOCATION': c.location || '-',
        'DISPOSITION / STATUS': c.status || 'NO STATUS',
        'DESCRIPTION / REMARKS': c.description || '-',
        'CREATOR / CALLER': c.statusUpdatedBy || c.assignedTo || 'Unassigned',
        'ALLOTTED TO': c.assignedTo || 'Unassigned',
        'POOL': c.pool || 'FRESH',
        'AMOUNT': c.amount ? `₹${c.amount}` : '-',
        'LAST UPDATED DATE': dateFormatted
      };
    });

    const wb = XLSX.utils.book_new();

    // Append Summary Sheet
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [
      { wch: 8 },
      { wch: 28 },
      { wch: 16 },
      { wch: 14 }
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Status Summary");

    // Append Leads Sheet
    const wsLeads = XLSX.utils.json_to_sheet(leadRows);
    wsLeads['!cols'] = [
      { wch: 8 },
      { wch: 18 },
      { wch: 26 },
      { wch: 18 },
      { wch: 18 },
      { wch: 24 },
      { wch: 34 },
      { wch: 22 },
      { wch: 22 },
      { wch: 16 },
      { wch: 14 },
      { wch: 18 }
    ];
    const sheetName = statusContext && statusContext !== 'All' ? `${statusContext.slice(0, 25)} Leads` : "All Leads";
    XLSX.utils.book_append_sheet(wb, wsLeads, sheetName);

    const todayStr = new Date().toISOString().slice(0, 10);
    const userTag = selectedManagerFilter && selectedManagerFilter !== 'ALL' ? `_${selectedManagerFilter}` : '';
    const statusTag = statusContext && statusContext !== 'All' ? `_${statusContext}` : '';
    const safeFilename = `Status_Hub_Leads${userTag}${statusTag}_${todayStr}.xlsx`.replace(/[^a-zA-Z0-9_\-\.]/g, '_');

    XLSX.writeFile(wb, safeFilename);
  };

  return (
    <div className="p-6 lg:p-8 bg-[var(--bg-color)] min-h-screen text-[var(--text-primary)]">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <h1 className="m-0 text-3xl font-black tracking-wide text-[var(--text-primary)]">STATUS HUB</h1>
            <p className="text-[11px] font-extrabold tracking-widest text-[var(--text-secondary)] uppercase mt-1">REAL-TIME CALL DISPOSITION ANALYTICS</p>
          </div>
          
          <div className="w-44 bg-[var(--bg-secondary)] border border-blue-500/30 rounded-2xl p-3 cursor-pointer transition-all hover:scale-[1.02] shadow-sm" onClick={() => setActiveStatus(null)}>
            <h3 className="text-blue-500 dark:text-blue-400 text-[10px] font-black tracking-wider m-0 mb-1 uppercase">TOTAL CALLS</h3>
            <p className="text-[var(--text-primary)] text-2xl font-black m-0 mb-2 leading-none">
              {STATUS_LIST.reduce((sum, status) => sum + visibleContacts.filter(c => c.status === status).length, 0)}
            </p>
            <div className="h-1 bg-[var(--border-color)] rounded-full overflow-hidden w-full">
               <div className="h-full w-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full"></div>
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={handleSetToday} style={isTodayActive ? btnActiveStyle : btnInactiveStyle}>TODAY</button>
            <button onClick={handleSetAll} style={isAllTimeActive ? btnActiveStyle : btnInactiveStyle}>ALL TIME</button>
            
            <div className="relative flex items-center gap-2 bg-[var(--bg-secondary)] rounded-xl px-3.5 h-[42px] border border-[var(--border-color)] ml-2 shadow-xs">
              <Calendar size={16} className="text-[var(--text-secondary)] shrink-0" />
              <input type="date" className="bg-transparent border-0 text-[var(--text-primary)] font-bold text-xs outline-none w-28 cursor-pointer" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <span className="text-[var(--text-secondary)] font-extrabold">-</span>
            <div className="relative flex items-center gap-2 bg-[var(--bg-secondary)] rounded-xl px-3.5 h-[42px] border border-[var(--border-color)] shadow-xs">
              <Calendar size={16} className="text-[var(--text-secondary)] shrink-0" />
              <input type="date" className="bg-transparent border-0 text-[var(--text-primary)] font-bold text-xs outline-none w-28 cursor-pointer" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>

            {(isAdmin || hasSubordinates) && (
              <div className="ml-2">
                <SearchableSelect 
                  value={selectedManagerFilter}
                  onChange={setSelectedManagerFilter}
                  options={
                    isAdmin
                      ? [
                          { label: '-- SELECT USER --', value: 'ALL' },
                          ...allUsers.map(u => ({ label: u.username.toUpperCase(), value: u.username }))
                        ]
                      : [
                          { label: '-- SELECT USER --', value: 'ALL' },
                          { label: `MY CALLS (${username.toUpperCase()})`, value: username },
                          ...mySubordinateUsernames.map(subUsername => ({ label: subUsername.toUpperCase(), value: subUsername }))
                        ]
                  }
                />
              </div>
            )}

            <button 
              className="h-[42px] px-4 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-black tracking-wider cursor-pointer flex items-center gap-2 hover:bg-emerald-500 hover:text-white transition-all shadow-sm"
              onClick={() => handleExportExcel(visibleContacts, activeStatus || 'All')}
              title="Download all filtered leads in Excel (.xlsx) format"
            >
              <Download size={15} /> EXPORT EXCEL (.XLSX)
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-10">

        {STATUS_LIST.map(status => {
          const count = visibleContacts.filter(c => c.status === status).length;
          const percentage = Math.min((count / 100) * 100, 100); 

          return (
            <div 
              key={status} 
              className={`bg-[var(--bg-secondary)] border rounded-2xl p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500 hover:shadow-lg relative overflow-hidden ${activeStatus === status ? 'border-emerald-500 -translate-y-0.5 shadow-lg shadow-emerald-500/10' : 'border-[var(--border-color)]'}`}
              onClick={() => setActiveStatus(activeStatus === status ? null : status)}
            >
              <h3 className={`text-[11px] font-extrabold tracking-wider uppercase mb-3 ${activeStatus === status ? 'text-emerald-600 dark:text-emerald-400 font-black' : 'text-[var(--text-secondary)]'}`}>{status}</h3>
              <p className="text-2xl font-black text-[var(--text-primary)] leading-none mb-4">{count}</p>
              <div className="h-1 bg-[var(--border-color)] rounded-full overflow-hidden w-full mt-3">
                <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${percentage}%` }}></div>
              </div>
            </div>
          );
        })}
      </div>

      {activeStatus && (
        <div className="bg-[var(--bg-secondary)] rounded-2xl p-6 border border-[var(--border-color)] overflow-x-auto w-full shadow-sm">
          <div className="text-[var(--text-primary)] font-extrabold text-base tracking-wide pb-4 mb-6 border-b border-[var(--border-color)] flex flex-wrap justify-between items-center gap-4">
            <div>CONTACTS MARKED AS: <span className="text-emerald-600 dark:text-emerald-400 font-black">{activeStatus}</span> ({filteredContacts.length})</div>
            <div className="flex items-center gap-3">
              <button 
                className="h-9 px-3.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-black tracking-wider cursor-pointer flex items-center gap-1.5 hover:bg-emerald-500 hover:text-white transition-all shadow-sm"
                onClick={() => handleExportExcel(filteredContacts, activeStatus)}
                title={`Download all ${activeStatus} leads in Excel (.xlsx) format`}
              >
                <Download size={14} /> EXPORT {activeStatus} (.XLSX)
              </button>
              <div className="flex items-center bg-[var(--bg-secondary)] rounded-xl px-3 py-1.5 border border-[var(--border-color)]">
                <Search size={14} className="text-[var(--text-secondary)] mr-2 shrink-0" />
                <input 
                  type="text" 
                  placeholder="Search..." 
                  value={localSearchTerm}
                  onChange={e => { setLocalSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="bg-transparent border-0 text-[var(--text-primary)] text-xs outline-none w-48"
                />
              </div>
            </div>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)' }}>PROSPECT NAME</th>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)' }}>MOBILE NUMBER</th>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)' }}>LOCATION</th>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)' }}>DESCRIPTION</th>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)' }}>CREATER NAME</th>
                <th style={{ letterSpacing: '1px', fontSize: '11px', color: 'var(--text-secondary)', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                    No contacts found with this status.
                  </td>
                </tr>
              ) : currentRecords.map(contact => (
                <tr key={contact.id}>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '15px' }}>{contact.name}</span>
                      <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span 
                          className="status-badge active"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDropdown(contact.id);
                            setSelectingStatusFor(contact.id);
                          }}
                          style={{ cursor: 'pointer', fontSize: '10px', padding: '1px 8px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '3px', background: 'rgba(19, 183, 130, 0.1)', color: '#13b782', border: '1px solid rgba(19, 183, 130, 0.25)' }}
                          title="Click to change status"
                        >
                          {contact.status || 'NO STATUS'} <span style={{ fontSize: '8px', opacity: 0.7 }}>▾</span>
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span 
                        onClick={() => handleDialContact(contact.phone)}
                        style={{ fontWeight: '700', color: '#13b782', fontSize: '13px', cursor: 'pointer' }}
                        title="Click to dial"
                      >
                        {contact.phone}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '13px' }}>{contact.location || 'N/A'}</span>
                  </td>
                  <td>
                    <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px' }}>{contact.description || 'N/A'}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '13px' }}>{contact.statusUpdatedBy || contact.assignedTo || 'Unassigned'}</span>
                      {isAdmin && contact.assignedTo && contact.assignedTo !== contact.statusUpdatedBy && (
                        <span style={{ fontSize: '10px', color: 'var(--accent-color)', fontWeight: '700' }}>Allotted: {contact.assignedTo}</span>
                      )}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                      <div className="action-buttons-group" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <div style={{ position: 'relative' }}>
                          <button 
                            className="icon-btn" 
                            onClick={() => setActiveDropdown(activeDropdown === contact.id ? null : contact.id)}
                            style={{ border: '1px solid var(--border-color)', color: 'var(--text-secondary)', borderRadius: '6px', padding: '6px', background: 'var(--bg-secondary)', cursor: 'pointer' }}
                          >
                            <MoreHorizontal size={16} />
                          </button>
                          
                          {activeDropdown === contact.id && (
                            <div style={{ position: 'absolute', right: '0', top: '100%', marginTop: '4px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0', zIndex: 10, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)', minWidth: '220px', overflow: 'hidden' }}>
                              
                              {selectingStatusFor === contact.id ? (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-color)' }}>
                                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-secondary)', letterSpacing: '1.5px', textTransform: 'uppercase' }}>SELECT STATUS</span>
                                    <button onClick={() => setSelectingStatusFor(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 0, display: 'flex', alignItems: 'center' }} title="Back to Actions">
                                      <ArrowLeft size={16} />
                                    </button>
                                  </div>
                                  <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                                    {[
                                      "INTERESTED", "FREE TRIAL", "ACCOUNT OPEN", "FOLLOW UP", "CALL BACK", "NPC", "VOICE MAIL",
                                      "SWITCH OFF", "BUSY TONE", "NOT REACHABLE", "NOT INTERESTED", "DND", "CALL CUT"
                                    ].map(status => (
                                      <button 
                                        key={status}
                                        onClick={() => handleStatusChange(contact.id, status)}
                                        style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '12px 20px', background: contact.status === status ? 'var(--bg-color)' : 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: contact.status === status ? 'var(--accent-color)' : 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '12px', fontWeight: '800', letterSpacing: '0.5px' }}
                                        onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                        onMouseOut={e => { e.currentTarget.style.background = contact.status === status ? 'var(--bg-color)' : 'transparent'; }}
                                      >
                                        <CheckCircle size={14} style={{ opacity: contact.status === status ? 1 : 0.2, color: contact.status === status ? 'var(--accent-color)' : 'var(--text-secondary)' }} /> {status}
                                      </button>
                                    ))}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div 
                                    onClick={() => setSelectingStatusFor(contact.id)}
                                    style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}
                                    title="Click to change status"
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                      <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-secondary)', letterSpacing: '1.5px', textTransform: 'uppercase' }}>NODE ACTIONS</span>
                                      <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--accent-color)' }}>CHANGE ▾</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-secondary)' }}>Current Status:</span>
                                      <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--accent-color)', padding: '2px 8px', background: 'var(--bg-color)', borderRadius: '12px' }}>
                                        {contact.status || 'NO STATUS SET'}
                                      </span>
                                    </div>
                                  </div>
                                  
                                  <button 
                                    onClick={() => setSelectingStatusFor(contact.id)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--accent-color)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
                                  >
                                    <CheckCircle size={16} /> CHANGE STATUS
                                  </button>

                                  {canEdit(contact) ? (
                                    <button 
                                      onClick={() => { navigate('/contacts', { state: { editContact: contact } }); setActiveDropdown(null); }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                      onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                      onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                    >
                                      <Edit size={16} /> EDIT DETAILS
                                    </button>
                                  ) : (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px', opacity: 0.4, cursor: 'not-allowed' }}>
                                      <Edit size={16} /> EDIT DETAILS
                                      <span style={{ fontSize: '9px', marginLeft: 'auto', letterSpacing: '1px' }}>NO ACCESS</span>
                                    </div>
                                  )}
                                  
                                  <button 
                                    onClick={() => { navigate('/salesorder', { state: { upgradeContact: contact } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <CreditCard size={16} /> SALES ORDER
                                  </button>

                                  <button 
                                    onClick={() => { navigate('/freetrial', { state: { upgradeContact: contact, targetStatus: 'FREE TRIAL' } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <Activity size={16} /> FREE TRIAL
                                  </button>

                                  <button 
                                    onClick={() => { navigate('/followup', { state: { upgradeContact: contact, targetStatus: 'FOLLOW UP' } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <Calendar size={16} /> FOLLOW UP
                                  </button>

                                  {isAdmin && (
                                    <button 
                                      onClick={() => { handleDelete(contact.id); setActiveDropdown(null); }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                      onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                      onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                      <Trash2 size={16} /> DELETE
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination 
            totalRecords={totalCount} 
            recordsPerPage={recordsPerPage} 
            currentPage={currentPage} 
            onPageChange={setCurrentPage} 
            onRecordsPerPageChange={setRecordsPerPage} 
          />
        </div>
      )}
    </div>
  );
};

export default Status;
