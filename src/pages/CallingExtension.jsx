import React, { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { PhoneCall, Edit2, Trash2, Check, Copy, FileSpreadsheet, FileText, Printer, Search, Eye, EyeOff, ChevronDown, CheckSquare, Square } from 'lucide-react';
import Pagination from '../components/Pagination';

const DEFAULT_EXTENSIONS = [
  { id: 'ext-1001', server: '', trunkName: 'GSM248', didNumber: '1001', extension: '1001', password: '1001', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1002', server: '', trunkName: 'GSM248', didNumber: '1002', extension: '1002', password: '1002', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1003', server: '', trunkName: 'GSM248', didNumber: '1003', extension: '1003', password: '1003', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1004', server: '', trunkName: 'GSM248', didNumber: '1004', extension: '1004', password: '1004', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1005', server: '', trunkName: 'GSM248', didNumber: '1005', extension: '1005', password: '1005', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1006', server: '', trunkName: 'GSM248', didNumber: '1006', extension: '1006', password: '1006', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1007', server: '', trunkName: 'GSM248', didNumber: '1007', extension: '1007', password: '1007', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1008', server: '', trunkName: 'GSM248', didNumber: '1008', extension: '1008', password: '1008', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1009', server: '', trunkName: 'GSM248', didNumber: '1009', extension: '1009', password: '1009', recording: true, createdAt: new Date().toISOString() },
  { id: 'ext-1010', server: '', trunkName: 'GSM248', didNumber: '1010', extension: '1010', password: '1010', recording: true, createdAt: new Date().toISOString() }
];

const sortByExtensionAsc = (list) =>
  [...list].sort((a, b) =>
    String(a.extension || '').localeCompare(String(b.extension || ''), undefined, {
      numeric: true,
      sensitivity: 'base'
    })
  );

const CallingExtension = () => {
  const [extensions, setExtensions] = useState(() => {
    try {
      const saved = localStorage.getItem('crm_calling_extensions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortByExtensionAsc(parsed.map(e => ({
            ...e,
            server: e.server || ''
          })));
        }
      }
    } catch (e) {}
    return sortByExtensionAsc(DEFAULT_EXTENSIONS);
  });

  const [availableTrunks, setAvailableTrunks] = useState(['GSM248', 'Open Vox', 'Primary Trunk', 'Tata Tele', 'Matrix Gateway']);

  const [formData, setFormData] = useState({
    server: '',
    trunkName: '',
    extension: '',
    password: '',
    didNumber: '',
    recording: true
  });

  const [formErrors, setFormErrors] = useState({});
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
    trunkName: true,
    didNumber: true,
    extension: true,
    password: true,
    recording: true,
    action: true
  });

  const colVisRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (colVisRef.current && !colVisRef.current.contains(e.target)) {
        setShowColVisMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch trunks from sip-trunks API / localStorage
  useEffect(() => {
    fetch('/api/sip-trunks')
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const trunkNames = data.map(t => t.trunkName).filter(Boolean);
          if (trunkNames.length > 0) {
            setAvailableTrunks(prev => Array.from(new Set([...trunkNames, ...prev])));
          }
        }
      })
      .catch(() => {
        try {
          const saved = localStorage.getItem('crm_sip_trunks');
          if (saved) {
            const parsed = JSON.parse(saved);
            const trunkNames = parsed.map(t => t.trunkName).filter(Boolean);
            if (trunkNames.length > 0) {
              setAvailableTrunks(prev => Array.from(new Set([...trunkNames, ...prev])));
            }
          }
        } catch (e) {}
      });
  }, []);

  // Fetch extensions from backend API on mount
  useEffect(() => {
    fetch('/api/calling-extensions')
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const migrated = sortByExtensionAsc(data.map(e => ({
            ...e,
            server: e.server || ''
          })));
          setExtensions(migrated);
          localStorage.setItem('crm_calling_extensions', JSON.stringify(migrated));
        }
      })
      .catch(() => {});
  }, []);

  const showToastMsg = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const persistExtensions = (newExts) => {
    const sorted = sortByExtensionAsc(newExts);
    setExtensions(sorted);
    localStorage.setItem('crm_calling_extensions', JSON.stringify(sorted));
    fetch('/api/calling-extensions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sorted)
    }).catch(() => {});
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (formErrors[name]) {
      setFormErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!formData.server.trim()) errors.server = 'Enter Server';
    if (!formData.trunkName.trim()) errors.trunkName = 'Enter Trunk Name';
    if (!formData.extension.trim()) errors.extension = 'Enter Extension';
    if (!formData.password.trim()) errors.password = 'Enter Password';
    if (!formData.didNumber.trim()) errors.didNumber = 'Enter DID Number';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToastMsg('⚠️ Please fill in all required fields');
      return;
    }

    if (editingId) {
      const updated = extensions.map(ext => ext.id === editingId ? { ...ext, ...formData } : ext);
      persistExtensions(updated);
      showToastMsg('✅ Calling Extension updated successfully!');
      setEditingId(null);
    } else {
      const newExt = {
        id: `ext-${formData.extension.trim() || Date.now()}`,
        ...formData,
        createdAt: new Date().toISOString()
      };
      const updated = [newExt, ...extensions];
      persistExtensions(updated);
      showToastMsg('✅ Calling Extension created successfully!');
    }

    setFormData({
      server: '',
      trunkName: '',
      extension: '',
      password: '',
      didNumber: '',
      recording: true
    });
    setFormErrors({});
  };

  const handleEdit = (ext) => {
    setEditingId(ext.id);
    setFormData({
      server: ext.server || '',
      trunkName: ext.trunkName || '',
      extension: ext.extension || '',
      password: ext.password || '',
      didNumber: ext.didNumber || '',
      recording: ext.recording !== undefined ? ext.recording : true
    });
    setFormErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      server: '',
      trunkName: '',
      extension: '',
      password: '',
      didNumber: '',
      recording: true
    });
    setFormErrors({});
  };

  const handleDelete = (id) => {
    const extToDelete = extensions.find(e => e.id === id);
    if (window.confirm(`Are you sure you want to delete Extension "${extToDelete?.extension || id}"?`)) {
      const updated = extensions.filter(e => e.id !== id);
      persistExtensions(updated);
      if (editingId === id) handleCancelEdit();
      showToastMsg('🗑️ Calling Extension deleted');
    }
  };

  const toggleRecording = (id) => {
    const updated = extensions.map(ext => {
      if (ext.id === id) {
        return { ...ext, recording: !ext.recording };
      }
      return ext;
    });
    persistExtensions(updated);
  };

  // Filter and sort extensions numerically by extension number
  const filteredExtensions = sortByExtensionAsc(extensions.filter(ext => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (ext.server || '').toLowerCase().includes(q) ||
      (ext.trunkName || '').toLowerCase().includes(q) ||
      (ext.didNumber || '').toLowerCase().includes(q) ||
      (ext.extension || '').toLowerCase().includes(q) ||
      (ext.password || '').toLowerCase().includes(q)
    );
  }));

  // Pagination calculations
  const totalEntries = filteredExtensions.length;
  const totalPages = Math.ceil(totalEntries / recordsPerPage) || 1;
  const startIndex = (currentPage - 1) * recordsPerPage;
  const endIndex = Math.min(startIndex + recordsPerPage, totalEntries);
  const currentRecords = filteredExtensions.slice(startIndex, endIndex);

  // Copy to clipboard
  const handleCopy = () => {
    if (filteredExtensions.length === 0) {
      showToastMsg('No records to copy');
      return;
    }
    const headers = ['Server', 'Trunk Name', 'DID Number', 'Extension', 'Password', 'Recording'];
    const rows = filteredExtensions.map(ext => [
      ext.server || '',
      ext.trunkName || '',
      ext.didNumber || '',
      ext.extension || '',
      ext.password || '',
      ext.recording ? 'Yes' : 'No'
    ].join('\t'));
    const tsv = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(tsv).then(() => {
      showToastMsg(`📋 Copied ${filteredExtensions.length} records to clipboard!`);
    }).catch(() => {
      showToastMsg('Failed to copy to clipboard');
    });
  };

  // Export to Excel (.xlsx)
  const handleExcel = () => {
    if (filteredExtensions.length === 0) {
      showToastMsg('No records to export');
      return;
    }
    const exportData = filteredExtensions.map(ext => ({
      'Server': ext.server || '',
      'Trunk Name': ext.trunkName || '',
      'DID Number': ext.didNumber || '',
      'Extension': ext.extension || '',
      'Password': ext.password || '',
      'Recording': ext.recording ? 'Yes' : 'No'
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Calling Extensions');
    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Calling_Extensions_${dateStr}.xlsx`);
    showToastMsg('📊 Excel file downloaded!');
  };

  // Export to CSV
  const handleCSV = () => {
    if (filteredExtensions.length === 0) {
      showToastMsg('No records to export');
      return;
    }
    const headers = ['Server', 'Trunk Name', 'DID Number', 'Extension', 'Password', 'Recording'];
    const rows = filteredExtensions.map(ext => [
      `"${(ext.server || '').replace(/"/g, '""')}"`,
      `"${(ext.trunkName || '').replace(/"/g, '""')}"`,
      `"${(ext.didNumber || '').replace(/"/g, '""')}"`,
      `"${(ext.extension || '').replace(/"/g, '""')}"`,
      `"${(ext.password || '').replace(/"/g, '""')}"`,
      `"${ext.recording ? 'Yes' : 'No'}"`
    ].join(','));
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Calling_Extensions_${new Date().toISOString().slice(0, 10)}.csv`);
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

      {/* Top Form: Create / Edit Calling Extension */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 sm:p-7 shadow-sm transition-colors">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {/* Row 1: Server, Trunk Name, Extension, Password */}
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
              {formErrors.server && (
                <span className="text-[11px] text-rose-500 font-semibold">{formErrors.server}</span>
              )}
            </div>

            {/* Trunk Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Trunk Name
              </label>
              <input
                type="text"
                name="trunkName"
                list="calling-ext-trunks"
                value={formData.trunkName}
                onChange={handleInputChange}
                placeholder="Trunk Name"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all"
              />
              <datalist id="calling-ext-trunks">
                {availableTrunks.map(t => (
                  <option key={t} value={t} />
                ))}
              </datalist>
              {formErrors.trunkName && (
                <span className="text-[11px] text-rose-500 font-semibold">{formErrors.trunkName}</span>
              )}
            </div>

            {/* Extension */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Extension
              </label>
              <input
                type="text"
                name="extension"
                value={formData.extension}
                onChange={handleInputChange}
                placeholder="Extension"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all font-mono"
              />
              {formErrors.extension && (
                <span className="text-[11px] text-rose-500 font-semibold">{formErrors.extension}</span>
              )}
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
                  className="w-full h-10 px-3 pr-9 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword(!showFormPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showFormPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {formErrors.password && (
                <span className="text-[11px] text-rose-500 font-semibold">{formErrors.password}</span>
              )}
            </div>
          </div>

          {/* Row 2: DID Number, Recording Checkbox, Create/Update Button */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            {/* DID Number */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                DID Number
              </label>
              <input
                type="text"
                name="didNumber"
                value={formData.didNumber}
                onChange={handleInputChange}
                placeholder="DID Number"
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-1 focus:ring-[#13b782]/40 transition-all font-mono"
              />
              {formErrors.didNumber && (
                <span className="text-[11px] text-rose-500 font-semibold">{formErrors.didNumber}</span>
              )}
            </div>

            {/* Recording Checkbox Toggle */}
            <div className="flex items-center gap-2.5 h-10 px-1">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="recording"
                  checked={formData.recording}
                  onChange={handleInputChange}
                  className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                />
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  Enable Call Recording
                </span>
              </label>
            </div>

            {/* Empty column placeholder for layout */}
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

      {/* Decorative Accent Divider Bar (Demo CRM Emerald Theme) */}
      <div className="w-full h-1 rounded-full bg-gradient-to-r from-[#13b782] via-teal-400 to-[#13b782]/20 opacity-80 shadow-xs" />

      {/* Bottom Section: View Extensions */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col gap-4 transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[#13b782] shadow-sm shadow-emerald-500/50" />
            <h2 className="text-base font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
              View Extensions
            </h2>
          </div>
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Total Extensions: <strong className="text-[var(--text-primary)] font-black">{extensions.length}</strong>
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
                    { key: 'trunkName', label: 'Trunk Name' },
                    { key: 'didNumber', label: 'DID Number' },
                    { key: 'extension', label: 'Extension' },
                    { key: 'password', label: 'Password' },
                    { key: 'recording', label: 'Recording' },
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
                {columns.trunkName && <th className="py-3.5 px-4 uppercase tracking-wider">Trunk Name</th>}
                {columns.didNumber && <th className="py-3.5 px-4 uppercase tracking-wider">DID Number</th>}
                {columns.extension && <th className="py-3.5 px-4 uppercase tracking-wider">Extension</th>}
                {columns.password && <th className="py-3.5 px-4 uppercase tracking-wider">Password</th>}
                {columns.recording && <th className="py-3.5 px-4 uppercase tracking-wider text-center">Recording</th>}
                {columns.action && <th className="py-3.5 px-4 uppercase tracking-wider text-center w-32">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {currentRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-secondary)] font-semibold">
                    No matching Extensions found.
                  </td>
                </tr>
              ) : (
                currentRecords.map(ext => (
                  <tr key={ext.id} className="hover:bg-emerald-500/5 transition-colors">
                    {columns.server && (
                      <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">
                        {ext.server || '—'}
                      </td>
                    )}
                    {columns.trunkName && (
                      <td className="py-3.5 px-4 text-[var(--text-secondary)] font-medium">
                        {ext.trunkName || '—'}
                      </td>
                    )}
                    {columns.didNumber && (
                      <td className="py-3.5 px-4 font-mono font-medium text-[var(--text-primary)]">
                        {ext.didNumber || '—'}
                      </td>
                    )}
                    {columns.extension && (
                      <td className="py-3.5 px-4 font-mono font-extrabold text-[var(--text-primary)]">
                        {ext.extension || '—'}
                      </td>
                    )}
                    {columns.password && (
                      <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1.5 font-mono">
                          <span>{visiblePasswords[ext.id] ? ext.password : '••••••••'}</span>
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility(ext.id)}
                            className="text-slate-400 hover:text-[var(--text-primary)] cursor-pointer"
                            title={visiblePasswords[ext.id] ? "Hide password" : "Show password"}
                          >
                            {visiblePasswords[ext.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                      </td>
                    )}
                    {columns.recording && (
                      <td className="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={!!ext.recording}
                          onChange={() => toggleRecording(ext.id)}
                          className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                          title="Toggle Call Recording"
                        />
                      </td>
                    )}
                    {columns.action && (
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(ext)}
                            className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-[#13b782] hover:text-white border border-emerald-500/30 text-[11px] font-black uppercase tracking-wider transition-all shadow-xs cursor-pointer active:scale-95"
                            title="Edit Extension"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ext.id)}
                            className="px-3 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-[11px] font-black uppercase tracking-wider transition-all shadow-xs cursor-pointer active:scale-95"
                            title="Delete Extension"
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

export default CallingExtension;
