import React, { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Server, Radio, Edit2, Trash2, Check, Copy, FileSpreadsheet, FileText, Printer, Search, Eye, EyeOff, Plus, ChevronDown, RefreshCw } from 'lucide-react';
import Pagination from '../components/Pagination';

const DEFAULT_TRUNKS = [
  {
    id: 'trunk-1',
    server: '',
    carrier: 'Open Vox',
    trunkName: 'GSM248',
    trunkIp: '192.168.1.248',
    userName: '',
    password: '',
    createdAt: new Date().toISOString()
  }
];

const SipTrunk = () => {
  const [trunks, setTrunks] = useState(() => {
    try {
      const saved = localStorage.getItem('crm_sip_trunks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(t => ({
            ...t,
            server: t.server || ''
          }));
        }
      }
    } catch (e) {}
    return DEFAULT_TRUNKS;
  });

  const [formData, setFormData] = useState({
    server: '',
    carrier: '',
    trunkName: '',
    trunkIp: '',
    userName: '',
    password: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState('');
  const [showColVisMenu, setShowColVisMenu] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [showFormPassword, setShowFormPassword] = useState(false);

  const [columns, setColumns] = useState({
    server: true,
    carrier: true,
    trunkName: true,
    trunkIp: true,
    userName: true,
    password: true,
    action: true
  });

  const colVisRef = useRef(null);

  // Close column visibility dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (colVisRef.current && !colVisRef.current.contains(e.target)) {
        setShowColVisMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch from backend API on mount
  useEffect(() => {
    fetch('/api/sip-trunks')
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const migrated = data.map(t => ({
            ...t,
            server: t.server || ''
          }));
          setTrunks(migrated);
          localStorage.setItem('crm_sip_trunks', JSON.stringify(migrated));
        }
      })
      .catch(() => {
        // Fallback to localStorage or default
      });
  }, []);

  const showToastMsg = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const persistTrunks = (newTrunks) => {
    setTrunks(newTrunks);
    localStorage.setItem('crm_sip_trunks', JSON.stringify(newTrunks));
    fetch('/api/sip-trunks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTrunks)
    }).catch(() => {});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.server.trim()) {
      showToastMsg('⚠️ Please enter a Server');
      return;
    }
    if (!formData.trunkName.trim()) {
      showToastMsg('⚠️ Please enter a Trunk Name');
      return;
    }
    if (!formData.trunkIp.trim()) {
      showToastMsg('⚠️ Please enter a Trunk IP Address');
      return;
    }

    if (editingId) {
      const updated = trunks.map(t => t.id === editingId ? { ...t, ...formData } : t);
      persistTrunks(updated);
      showToastMsg('✅ SIP Trunk updated successfully!');
      setEditingId(null);
    } else {
      const newTrunk = {
        id: `trunk-${Date.now()}`,
        ...formData,
        createdAt: new Date().toISOString()
      };
      const updated = [newTrunk, ...trunks];
      persistTrunks(updated);
      showToastMsg('✅ SIP Trunk created successfully!');
    }

    setFormData({
      server: '',
      carrier: '',
      trunkName: '',
      trunkIp: '',
      userName: '',
      password: ''
    });
  };

  const handleEdit = (trunk) => {
    setEditingId(trunk.id);
    setFormData({
      server: trunk.server || '',
      carrier: trunk.carrier || '',
      trunkName: trunk.trunkName || '',
      trunkIp: trunk.trunkIp || '',
      userName: trunk.userName || '',
      password: trunk.password || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      server: '',
      carrier: '',
      trunkName: '',
      trunkIp: '',
      userName: '',
      password: ''
    });
  };

  const handleDelete = (id) => {
    const trunkToDelete = trunks.find(t => t.id === id);
    if (window.confirm(`Are you sure you want to delete SIP Trunk "${trunkToDelete?.trunkName || id}"?`)) {
      const updated = trunks.filter(t => t.id !== id);
      persistTrunks(updated);
      if (editingId === id) handleCancelEdit();
      showToastMsg('🗑️ SIP Trunk deleted');
    }
  };

  // Filtered trunks based on search
  const filteredTrunks = trunks.filter(t => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (t.server || '').toLowerCase().includes(q) ||
      (t.carrier || '').toLowerCase().includes(q) ||
      (t.trunkName || '').toLowerCase().includes(q) ||
      (t.trunkIp || '').toLowerCase().includes(q) ||
      (t.userName || '').toLowerCase().includes(q)
    );
  });

  // Pagination calculations
  const totalEntries = filteredTrunks.length;
  const totalPages = Math.ceil(totalEntries / recordsPerPage) || 1;
  const startIndex = (currentPage - 1) * recordsPerPage;
  const endIndex = Math.min(startIndex + recordsPerPage, totalEntries);
  const currentRecords = filteredTrunks.slice(startIndex, endIndex);

  // Copy to clipboard
  const handleCopy = () => {
    if (filteredTrunks.length === 0) {
      showToastMsg('No records to copy');
      return;
    }
    const headers = ['Server', 'Carrier', 'Trunk Name', 'Trunk IP', 'User Name', 'Password'];
    const rows = filteredTrunks.map(t => [
      t.server || '',
      t.carrier || '',
      t.trunkName || '',
      t.trunkIp || '',
      t.userName || '',
      t.password || ''
    ].join('\t'));
    const tsv = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(tsv).then(() => {
      showToastMsg(`📋 Copied ${filteredTrunks.length} records to clipboard!`);
    }).catch(() => {
      showToastMsg('Failed to copy to clipboard');
    });
  };

  // Export to Excel (.xlsx)
  const handleExcel = () => {
    if (filteredTrunks.length === 0) {
      showToastMsg('No records to export');
      return;
    }
    const exportData = filteredTrunks.map(t => ({
      'Server': t.server || '',
      'Carrier': t.carrier || '',
      'Trunk Name': t.trunkName || '',
      'Trunk IP': t.trunkIp || '',
      'User Name': t.userName || '',
      'Password': t.password || ''
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SIP Trunks');
    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `SIP_Trunks_${dateStr}.xlsx`);
    showToastMsg('📊 Excel file downloaded!');
  };

  // Export to CSV
  const handleCSV = () => {
    if (filteredTrunks.length === 0) {
      showToastMsg('No records to export');
      return;
    }
    const headers = ['Server', 'Carrier', 'Trunk Name', 'Trunk IP', 'User Name', 'Password'];
    const rows = filteredTrunks.map(t => [
      `"${(t.server || '').replace(/"/g, '""')}"`,
      `"${(t.carrier || '').replace(/"/g, '""')}"`,
      `"${(t.trunkName || '').replace(/"/g, '""')}"`,
      `"${(t.trunkIp || '').replace(/"/g, '""')}"`,
      `"${(t.userName || '').replace(/"/g, '""')}"`,
      `"${(t.password || '').replace(/"/g, '""')}"`
    ].join(','));
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `SIP_Trunks_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToastMsg('📄 CSV file downloaded!');
  };

  // Print view
  const handlePrint = () => {
    window.print();
  };

  const togglePasswordVisibility = (id) => {
    setVisiblePasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="w-full flex flex-col gap-6 text-[var(--text-primary)]">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-[#13b782] text-white font-bold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}

      {/* Top Form: Create / Edit SIP Trunk */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 sm:p-7 shadow-sm transition-colors">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {/* Row 1: Server, Carrier, Trunk Name, Trunk IP Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Server */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Server
              </label>
              <input
                type="text"
                name="server"
                value={formData.server}
                onChange={handleInputChange}
                placeholder="Server Name"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
              />
            </div>

            {/* Carrier */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Carrier
              </label>
              <input
                type="text"
                name="carrier"
                value={formData.carrier}
                onChange={handleInputChange}
                placeholder="Carrier Name"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
              />
            </div>

            {/* Trunk Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Trunk Name
              </label>
              <input
                type="text"
                name="trunkName"
                value={formData.trunkName}
                onChange={handleInputChange}
                placeholder="Trunk Name"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
              />
            </div>

            {/* Trunk IP Address */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Trunk IP Address
              </label>
              <input
                type="text"
                name="trunkIp"
                value={formData.trunkIp}
                onChange={handleInputChange}
                placeholder="Trunk IP Address"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all font-mono"
              />
            </div>
          </div>

          {/* Row 2: User Name, Password, Create/Update Button */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            {/* User Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                User Name
              </label>
              <input
                type="text"
                name="userName"
                value={formData.userName}
                onChange={handleInputChange}
                placeholder="User Name"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <input
                  type={showFormPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Password"
                  className="w-full h-10 px-3 pr-9 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword(!showFormPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showFormPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Empty column placeholder for spacing */}
            <div className="hidden lg:block"></div>

            {/* Submit / Cancel Buttons */}
            <div className="flex items-center justify-end gap-2.5">
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="h-10 px-4 rounded-xl bg-slate-500/10 hover:bg-slate-500/20 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-color)] transition-all cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="h-10 px-6 rounded-xl bg-[#13b782] hover:bg-[#0fa674] text-white text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 cursor-pointer active:scale-98 flex items-center justify-center gap-2"
              >
                <span>{editingId ? 'Update' : 'Create'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Decorative Accent Divider Bar (CRM Emerald Theme) */}
      <div className="w-full h-1 rounded-full bg-gradient-to-r from-[#13b782] via-teal-400 to-[#13b782]/20 opacity-80 shadow-xs" />

      {/* Bottom Section: View SIP Trunk */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col gap-4 transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[#13b782] shadow-sm shadow-emerald-500/50" />
            <h2 className="text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              View SIP Trunk
            </h2>
          </div>
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Total Trunks: <strong className="text-[var(--text-primary)] font-black">{trunks.length}</strong>
          </span>
        </div>

        {/* DataTables Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
          {/* Action buttons & page size */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Column visibility */}
            <div className="relative" ref={colVisRef}>
              <button
                type="button"
                onClick={() => setShowColVisMenu(!showColVisMenu)}
                className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/50 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#13b782]/40 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <span>Column visibility</span>
                <ChevronDown size={13} />
              </button>

              {showColVisMenu && (
                <div className="absolute top-full left-0 mt-1 w-48 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl p-2 shadow-2xl z-50 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100">
                  <div className="text-[10px] font-bold text-[var(--text-secondary)] px-2 py-1 uppercase tracking-wider">Toggle Columns</div>
                  {[
                    { key: 'server', label: 'Server' },
                    { key: 'carrier', label: 'Carrier' },
                    { key: 'trunkName', label: 'Trunk Name' },
                    { key: 'trunkIp', label: 'Trunk IP' },
                    { key: 'userName', label: 'User Name' },
                    { key: 'password', label: 'Password' },
                    { key: 'action', label: 'Action' }
                  ].map(c => (
                    <label key={c.key} className="flex items-center gap-2 px-2 py-1 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-primary)] rounded-md cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columns[c.key]}
                        onChange={() => setColumns(prev => ({ ...prev, [c.key]: !prev[c.key] }))}
                        className="rounded accent-[#13b782] cursor-pointer"
                      />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Copy */}
            <button
              type="button"
              onClick={handleCopy}
              className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/50 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#13b782]/40 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Copy visible table records to clipboard"
            >
              <Copy size={13} />
              <span>Copy</span>
            </button>

            {/* Excel */}
            <button
              type="button"
              onClick={handleExcel}
              className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/50 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#13b782]/40 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Export records to Excel (.xlsx)"
            >
              <FileSpreadsheet size={13} />
              <span>Excel</span>
            </button>

            {/* CSV */}
            <button
              type="button"
              onClick={handleCSV}
              className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/50 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#13b782]/40 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Export records to CSV"
            >
              <FileText size={13} />
              <span>CSV</span>
            </button>

            {/* Print */}
            <button
              type="button"
              onClick={handlePrint}
              className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/50 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#13b782]/40 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Print table"
            >
              <Printer size={13} />
              <span>Print</span>
            </button>
          </div>

          {/* Search box on right */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)] font-bold uppercase tracking-wider">Search:</span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder=""
              className="h-8 px-3 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 w-44 sm:w-56 transition-all"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="w-full overflow-x-auto rounded-xl border border-[var(--border-color)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] font-black text-[11px]">
                {columns.server && <th className="py-3.5 px-4 uppercase tracking-wider">Server</th>}
                {columns.carrier && <th className="py-3.5 px-4 uppercase tracking-wider">Carrier</th>}
                {columns.trunkName && <th className="py-3.5 px-4 uppercase tracking-wider">Trunk Name</th>}
                {columns.trunkIp && <th className="py-3.5 px-4 uppercase tracking-wider">Trunk IP</th>}
                {columns.userName && <th className="py-3.5 px-4 uppercase tracking-wider">User Name</th>}
                {columns.password && <th className="py-3.5 px-4 uppercase tracking-wider">Password</th>}
                {columns.action && <th className="py-3.5 px-4 uppercase tracking-wider text-center w-32">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {currentRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-secondary)] font-semibold">
                    No matching SIP Trunks found.
                  </td>
                </tr>
              ) : (
                currentRecords.map(trunk => (
                  <tr key={trunk.id} className="hover:bg-emerald-500/5 transition-colors">
                    {columns.server && (
                      <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">
                        {trunk.server || '—'}
                      </td>
                    )}
                    {columns.carrier && (
                      <td className="py-3.5 px-4 text-[var(--text-secondary)] font-medium">
                        {trunk.carrier || '—'}
                      </td>
                    )}
                    {columns.trunkName && (
                      <td className="py-3.5 px-4 font-extrabold text-[var(--text-primary)]">
                        {trunk.trunkName || '—'}
                      </td>
                    )}
                    {columns.trunkIp && (
                      <td className="py-3.5 px-4 font-mono font-medium text-[var(--text-primary)]">
                        {trunk.trunkIp || '—'}
                      </td>
                    )}
                    {columns.userName && (
                      <td className="py-3.5 px-4 text-[var(--text-secondary)] font-medium">
                        {trunk.userName || ''}
                      </td>
                    )}
                    {columns.password && (
                      <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                        {trunk.password ? (
                          <div className="flex items-center gap-1.5 font-mono">
                            <span>{visiblePasswords[trunk.id] ? trunk.password : '••••••••'}</span>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(trunk.id)}
                              className="text-slate-400 hover:text-[var(--text-primary)] cursor-pointer"
                              title={visiblePasswords[trunk.id] ? "Hide password" : "Show password"}
                            >
                              {visiblePasswords[trunk.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                        ) : (
                          ''
                        )}
                      </td>
                    )}
                    {columns.action && (
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(trunk)}
                            className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-[#13b782] hover:text-white border border-emerald-500/30 text-[11px] font-black uppercase tracking-wider transition-all shadow-xs cursor-pointer active:scale-95"
                            title="Edit SIP Trunk"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(trunk.id)}
                            className="px-3 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-[11px] font-black uppercase tracking-wider transition-all shadow-xs cursor-pointer active:scale-95"
                            title="Delete SIP Trunk"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Pagination
            totalRecords={totalEntries}
            recordsPerPage={recordsPerPage}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onRecordsPerPageChange={setRecordsPerPage}
            pageSizeOptions={[10, 20, 50, 100, 1000000]}
          />
        </div>
      </div>
    </div>
  );
};

export default SipTrunk;
