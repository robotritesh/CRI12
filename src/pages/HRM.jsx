import React, { useState, useEffect, useRef } from 'react';
import { BarChart2, Phone, Activity, UserCheck, XCircle, Users, Plus, Calendar, Edit2, Trash2, Check, Download } from 'lucide-react';
import { INITIAL_ROLES } from '../config/roles';

const HRM = () => {
  const [timeFilter, setTimeFilter] = useState('TODAY');
  const [candidates, setCandidates] = useState([]);
  const [systemUsers, setSystemUsers] = useState([]);
  const [inlineAdding, setInlineAdding] = useState(false);
  const [inlineEditId, setInlineEditId] = useState(null);
  const [selectedHr, setSelectedHr] = useState(null);
  const [formData, setFormData] = useState({ id: '', candidateName: '', number: '', location: '', status: 'Interviewing', feedback: '' });
  const nameInputRef = useRef(null);

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const isAdmin = currentUser && currentUser.status && currentUser.status.toUpperCase() === 'ADMIN';
  const currentUsername = currentUser ? (currentUser.username || 'HR User') : 'Unknown';

  const fetchInitialData = async () => {
    try {
      const resHrm = await fetch('/api/hrm?t=' + Date.now(), { cache: 'no-store' });
      const candidatesData = await resHrm.json();
      if (Array.isArray(candidatesData)) setCandidates(candidatesData);
    } catch(err) {
      console.error('Error fetching hrm:', err);
    }
    
    try {
      const resUsers = await fetch('/api/users?t=' + Date.now(), { cache: 'no-store' });
      const usersData = await resUsers.json();
      if (Array.isArray(usersData)) setSystemUsers(usersData);
    } catch(err) {
      console.error('Error fetching users:', err);
    }
  };

  const fetchCandidatesOnly = () => {
    fetch('/api/hrm?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setCandidates(data);
      })
      .catch(err => console.error('Error fetching candidates:', err));
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const handleSave = async () => {
    if (!formData.candidateName) {
      alert("Candidate Name is required to save.");
      return;
    }

    const payload = {
      ...formData,
      handler: inlineEditId ? formData.handler : (isAdmin && selectedHr ? selectedHr : currentUsername),
      date: inlineEditId ? formData.date : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()
    };
    
    if (!inlineEditId) {
      delete payload.id;
    }
    
    const url = inlineEditId ? `/api/hrm/${formData.id}` : '/api/hrm';
    const method = inlineEditId ? 'PUT' : 'POST';
    
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        // Close edit/add mode completely after saving
        setInlineAdding(false);
        setInlineEditId(null);
        fetchCandidatesOnly();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this candidate?")) {
      try {
        await fetch(`/api/hrm/${id}`, { method: 'DELETE' });
        fetchCandidatesOnly();
      } catch(e) {}
    }
  };

  const startInlineAdd = () => {
    setFormData({ id: '', candidateName: '', number: '', location: '', status: 'Interviewing', feedback: '' });
    setInlineEditId(null);
    setInlineAdding(true);
  };

  const startInlineEdit = (row) => {
    setFormData({ feedback: '', ...row });
    setInlineAdding(false);
    setInlineEditId(row.id);
  };

  const cancelInline = () => {
    setInlineAdding(false);
    setInlineEditId(null);
  };

  const exportData = () => {
    if (visibleCandidates.length === 0) {
      alert("No data to export.");
      return;
    }
    
    const headers = ["DATE ADDED", "HANDLED BY", "NAME", "NUMBER", "LOCATION", "STATUS", "FEEDBACK"];
    const csvRows = [headers.join(',')];
    
    visibleCandidates.forEach(c => {
      const row = [
        `"${c.date || ''}"`,
        `"${c.handler || ''}"`,
        `"${c.candidateName || ''}"`,
        `"${c.number || ''}"`,
        `"${c.location || ''}"`,
        `"${c.status || ''}"`,
        `"${c.feedback || ''}"`
      ];
      csvRows.push(row.join(','));
    });
    
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `hr_candidates_export_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const todayStart = new Date().setHours(0, 0, 0, 0);
  const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;

  const visibleCandidates = candidates.filter(c => {
    // 1. Admin oversight / Ownership check
    if (!isAdmin && c.handler !== currentUsername) return false;
    if (isAdmin && selectedHr && c.handler !== selectedHr) return false;
    
    // 2. Time Filter logic
    if (timeFilter !== 'ALL TIME') {
      let itemTime = parseInt(c.id);
      if (isNaN(itemTime) || itemTime < 1000000000000) {
        itemTime = new Date(c.date).getTime();
      }
      
      if (!isNaN(itemTime)) {
        if (timeFilter === 'TODAY' && itemTime < todayStart) return false;
        if (timeFilter === 'WEEK' && itemTime < weekStart) return false;
      }
    }
    
    return true;
  });

  const hrStatsMap = {};
  
  // Pre-populate known HR users for Admins
  if (isAdmin) {
    let hrRoles = ['HR'];
    try {
      const saved = localStorage.getItem('systemRoles');
      const roles = saved ? JSON.parse(saved) : INITIAL_ROLES;
      hrRoles = roles.filter(r => r.modules && r.modules.includes('HRM') && r.id !== 'admin').map(r => r.title.toUpperCase().trim());
    } catch(e) {}

    systemUsers.forEach(u => {
      const status = u.status ? u.status.toUpperCase().trim() : '';
      if (status && (hrRoles.includes(status) || status.includes('HR') || status.includes('RECRUIT'))) {
        const key = u.username || u.name || u.number || 'Unknown HR';
        hrStatsMap[key] = { totalCalls: 0, interviewing: 0, selected: 0, rejected: 0 };
      }
    });
  }

  visibleCandidates.forEach(c => {
    const h = c.handler || 'Unknown';
    if (!hrStatsMap[h]) {
      hrStatsMap[h] = { totalCalls: 0, interviewing: 0, selected: 0, rejected: 0 };
    }
    hrStatsMap[h].totalCalls += 1;
    if (c.status === 'Interviewing') hrStatsMap[h].interviewing += 1;
    if (c.status === 'Selected') hrStatsMap[h].selected += 1;
    if (c.status === 'Rejected') hrStatsMap[h].rejected += 1;
  });

  const hrPerformance = Object.keys(hrStatsMap).map((h, i) => {
    const matchedUser = systemUsers.find(u => u.username === h || u.number === h);
    return {
      id: i,
      name: h,
      role: matchedUser ? matchedUser.status : 'HR ASSOCIATE',
      initial: h.charAt(0).toUpperCase(),
      stats: hrStatsMap[h]
    };
  });

  // Ensure current user is in performance cards even if empty
  if (!isAdmin && !hrStatsMap[currentUsername]) {
    const matchedUser = systemUsers.find(u => u.username === currentUsername || u.number === currentUsername);
    hrPerformance.push({
      id: 999,
      name: currentUsername,
      role: matchedUser ? matchedUser.status : 'HR ASSOCIATE',
      initial: currentUsername.charAt(0).toUpperCase(),
      stats: { totalCalls: 0, interviewing: 0, selected: 0, rejected: 0 }
    });
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSave();
    }
  };

  const renderInlineRow = (isNew, keyId) => (
    <tr className="bg-emerald-500/5 border-b border-[var(--border-color)]" key={keyId}>
      <td className="p-3.5 whitespace-nowrap text-xs text-[var(--text-secondary)] font-mono flex items-center gap-1.5"><Calendar size={14} /> {isNew ? new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase() : formData.date}</td>
      <td className="p-3.5 font-bold text-xs text-[var(--text-primary)]">{isNew ? currentUsername : formData.handler}</td>
      <td className="p-3.5">
        <input ref={nameInputRef} onKeyDown={handleKeyDown} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" type="text" placeholder="Enter name..." value={formData.candidateName} onChange={e => setFormData({...formData, candidateName: e.target.value})} />
      </td>
      <td className="p-3.5">
        <input onKeyDown={handleKeyDown} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500 font-mono" type="text" placeholder="Enter number..." value={formData.number} onChange={e => setFormData({...formData, number: e.target.value})} />
      </td>
      <td className="p-3.5">
        <input onKeyDown={handleKeyDown} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" type="text" placeholder="Enter location..." value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} />
      </td>
      <td className="p-3.5 min-w-[130px]">
        <select className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
          <option value="Interviewing">Interviewing</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
          <option value="On Hold">On Hold</option>
        </select>
      </td>
      <td className="p-3.5">
        <input onKeyDown={handleKeyDown} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" type="text" placeholder="Enter feedback description..." value={formData.feedback || ''} onChange={e => setFormData({...formData, feedback: e.target.value})} />
      </td>
      <td className="p-3.5 flex items-center gap-1.5">
        <button type="button" className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors cursor-pointer" onClick={handleSave} title="Save">
          <Check size={16} />
        </button>
        <button type="button" className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition-colors cursor-pointer" onClick={cancelInline} title="Cancel">
          <Trash2 size={16} />
        </button>
      </td>
    </tr>
  );

  return (
    <div className="p-6 lg:p-10 flex flex-col gap-10 max-w-full overflow-x-hidden text-[var(--text-primary)]">
      <div>
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center text-emerald-400 bg-white/[0.02]">
              <BarChart2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-[var(--text-primary)] m-0 tracking-wide">HR Team Performance</h2>
              <p className="text-[10px] font-extrabold tracking-widest text-[var(--text-secondary)] uppercase mt-0.5">{isAdmin ? 'ADMIN OVERSIGHT DASHBOARD' : 'MY PERFORMANCE'}</p>
            </div>
          </div>
          
          <div className="flex rounded-full border border-[var(--border-color)] overflow-hidden bg-[var(--bg-secondary,#1e293b)]">
            {['TODAY', 'WEEK', 'ALL TIME'].map(filter => (
              <button 
                key={filter}
                className={`px-4 py-2 text-xs font-black tracking-wider transition-all cursor-pointer ${timeFilter === filter ? 'bg-emerald-500 text-slate-950' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                onClick={() => setTimeFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
        
        <div className="flex flex-wrap gap-6 mt-6">
          {hrPerformance.map(hr => (
            <div 
              className={`bg-[var(--bg-secondary,#1e293b)] border rounded-2xl p-6 w-80 shadow-md transition-all duration-200 ${selectedHr === hr.name ? 'border-emerald-500 shadow-emerald-500/15 -translate-y-0.5' : 'border-[var(--border-color)] hover:border-slate-600'}`} 
              key={hr.id}
              onClick={() => isAdmin && setSelectedHr(selectedHr === hr.name ? null : hr.name)}
              style={{ cursor: isAdmin ? 'pointer' : 'default' }}
            >
              <div className="flex items-center gap-4 mb-5">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-black text-sm flex items-center justify-center shrink-0">{hr.initial}</div>
                <div>
                  <h3 className="m-0 text-sm font-black text-[var(--text-primary)] tracking-wide">{hr.name}</h3>
                  <p className="m-0 text-[10px] font-bold text-[var(--text-secondary)] uppercase mt-0.5">{hr.role}</p>
                </div>
              </div>
              
              <div className="flex flex-col gap-2.5 pt-4 border-t border-[var(--border-color)] text-xs">
                <div className="flex justify-between items-center text-[var(--text-primary)] font-bold">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]"><Phone size={14} /> TOTAL CALLS</span>
                  <span className="font-mono text-sm">{hr.stats.totalCalls}</span>
                </div>
                <div className="flex justify-between items-center text-[var(--text-secondary)] font-semibold">
                  <span className="flex items-center gap-1.5"><Activity size={14} /> INTERVIEWING</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{hr.stats.interviewing}</span>
                </div>
                <div className="flex justify-between items-center text-[var(--text-secondary)] font-semibold">
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"><UserCheck size={14} /> SELECTED</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{hr.stats.selected}</span>
                </div>
                <div className="flex justify-between items-center text-[var(--text-secondary)] font-semibold">
                  <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400"><XCircle size={14} /> REJECTED</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">{hr.stats.rejected}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl border border-[var(--border-color)] flex items-center justify-center text-emerald-500 bg-emerald-500/10">
              <Users size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-[var(--text-primary)] m-0 tracking-wide">{isAdmin && selectedHr ? `Candidate Hiring Details: ${selectedHr}` : 'Candidate Hiring Details'}</h2>
              <p className="text-[10px] font-extrabold tracking-widest text-[var(--text-secondary)] uppercase mt-0.5">LIVE ENTRY TRACKER</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button 
                onClick={exportData}
                className="py-2 px-4 bg-transparent border border-[var(--border-color)] hover:border-emerald-500 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl text-xs font-bold tracking-wider uppercase flex items-center gap-2 transition-all cursor-pointer"
              >
                <Download size={16} /> EXPORT DATA
              </button>
            )}
            <button className="py-2 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-black tracking-wider uppercase flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-emerald-500/20" onClick={startInlineAdd}>
              <Plus size={16} /> ADD ROW
            </button>
          </div>
        </div>

        <div className="bg-[var(--bg-secondary,#1e293b)] rounded-2xl border border-[var(--border-color)] overflow-x-auto shadow-sm mt-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-white/[0.02]">
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">DATE ADDED</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">HANDLED BY</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">NAME</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">NUMBER</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">LOCATION</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px] min-w-[130px]">STATUS</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">FEEDBACK</th>
                <th className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {inlineAdding && renderInlineRow(true, 'new')}
              
              {[...visibleCandidates].reverse().map(row => {
                if (inlineEditId === row.id) {
                  return renderInlineRow(false, row.id);
                }
                return (
                  <tr key={row.id} className="border-b border-[var(--border-color)] hover:bg-white/[0.02] transition-colors">
                    <td className="p-4 text-[var(--text-secondary)] font-mono whitespace-nowrap"><Calendar size={14} className="inline mr-1 text-slate-500" /> {row.date}</td>
                    <td className="p-4 font-bold text-[var(--text-primary)]">{row.handler}</td>
                    <td className="p-4 text-[var(--text-primary)] font-semibold">{row.candidateName}</td>
                    <td className="p-4 font-mono text-[var(--text-secondary)]">{row.number}</td>
                    <td className="p-4 text-[var(--text-secondary)]">{row.location}</td>
                    <td className="p-4 min-w-[130px]">
                      <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase ${row.status === 'Selected' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : row.status === 'Rejected' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="p-4 text-[var(--text-secondary)]">{row.feedback || ''}</td>
                    <td className="p-4 flex items-center gap-1.5">
                      <button type="button" className="p-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-slate-500/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-color)] transition-colors cursor-pointer" onClick={() => startInlineEdit(row)}>
                        <Edit2 size={16} />
                      </button>
                      {isAdmin && (
                        <button type="button" className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white transition-colors cursor-pointer" onClick={() => handleDelete(row.id)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibleCandidates.length === 0 && !inlineAdding && (
                <tr>
                  <td colSpan="8" className="p-10 text-center text-[var(--text-secondary)] opacity-50">
                    No candidates found. Click ADD ROW to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default HRM;
