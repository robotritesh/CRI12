import React, { useState, useRef } from 'react';
import { FileSpreadsheet, UploadCloud, Check, HelpCircle, ArrowLeft, CheckCircle2, ChevronRight } from 'lucide-react';

const API = '';

const POOLS = ['FRESH', 'WARM', 'HOT', 'COLD', 'OUTBOUND', 'CALLBACK'];

export default function SheetsImport() {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({ name: '', phone: '', email: '', location: '' });
  const [pool, setPool] = useState('FRESH');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const parseCSV = (text) => {
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length < 2) return { headers: [], rows: [] };
    const parseRow = (line) => {
      const res = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') { inQuotes = !inQuotes; }
        else if (line[i] === ',' && !inQuotes) { res.push(current.trim()); current = ''; }
        else { current += line[i]; }
      }
      res.push(current.trim());
      return res;
    };
    const hdrs = parseRow(lines[0]);
    const data = lines.slice(1).map(line => {
      const vals = parseRow(line);
      const obj = {};
      hdrs.forEach((h, i) => { obj[h] = vals[i] || ''; });
      return obj;
    }).filter(row => Object.values(row).some(v => v));
    return { headers: hdrs, rows: data };
  };

  const handleFile = (f) => {
    if (!f) return;
    if (!f.name.endsWith('.csv') && !f.name.endsWith('.txt')) {
      showToast('❌ Only CSV or TXT files supported');
      return;
    }
    setFile(f);
    const reader = new FileReader();
    reader.onload = (e) => {
      const { headers: hdrs, rows: data } = parseCSV(e.target.result);
      if (hdrs.length === 0) { showToast('❌ Invalid CSV file'); return; }
      setHeaders(hdrs);
      setRows(data);
      // Auto-detect mapping
      const autoMap = { name: '', phone: '', email: '', location: '' };
      hdrs.forEach(h => {
        const hl = h.toLowerCase();
        if (!autoMap.name && (hl.includes('name') || hl === 'naam')) autoMap.name = h;
        if (!autoMap.phone && (hl.includes('phone') || hl.includes('mobile') || hl.includes('contact') || hl.includes('number'))) autoMap.phone = h;
        if (!autoMap.email && hl.includes('email')) autoMap.email = h;
        if (!autoMap.location && (hl.includes('city') || hl.includes('location') || hl.includes('address') || hl.includes('state'))) autoMap.location = h;
      });
      setMapping(autoMap);
      setStep(2);
      showToast(`✅ ${data.length} rows detected!`);
    };
    reader.readAsText(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const doImport = async () => {
    setImporting(true);
    try {
      const r = await fetch(`${API}/api/sheets/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows, mapping, pool, batchId: `sheets_${Date.now()}` })
      });
      const data = await r.json();
      setResult(data);
      setStep(3);
      showToast(`✅ ${data.added || rows.length} contacts imported!`);
    } catch { 
      showToast('❌ Import failed'); 
    }
    setImporting(false);
  };

  const reset = () => { 
    setStep(1); 
    setFile(null); 
    setHeaders([]); 
    setRows([]); 
    setMapping({ name: '', phone: '', email: '', location: '' }); 
    setResult(null); 
    setPool('FRESH'); 
  };

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] flex items-center gap-3">
          <FileSpreadsheet size={28} className="text-emerald-500" /> Google Sheets / CSV Import
        </h1>
        <p className="text-xs text-[var(--text-secondary,#94a3b8)] font-medium mt-1">
          Bulk import contacts into CRM database from CSV files
        </p>
      </div>

      {/* Steps Bar */}
      <div className="flex items-center gap-3 mb-8 overflow-x-auto pb-1">
        {[
          { n: 1, label: 'Upload File' },
          { n: 2, label: 'Map Columns' },
          { n: 3, label: 'Done' }
        ].map((s) => (
          <div 
            key={s.n} 
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase flex items-center gap-2 border transition-all ${
              step === s.n 
                ? 'bg-emerald-600/15 border-emerald-500/50 text-emerald-400 shadow-md' 
                : step > s.n 
                  ? 'bg-slate-800/60 border-emerald-500/30 text-emerald-400' 
                  : 'bg-[var(--bg-surface,#111827)] border-[var(--border-color,rgba(255,255,255,0.08))] text-[var(--text-secondary,#94a3b8)]'
            }`}
          >
            {step > s.n ? <Check size={14} /> : <span>{s.n}.</span>} {s.label}
          </div>
        ))}
      </div>

      {/* Step 1 — Upload */}
      {step === 1 && (
        <div>
          {/* Drag Drop Zone */}
          <div 
            onDragOver={e => { e.preventDefault(); setDragOver(true); }} 
            onDragLeave={() => setDragOver(false)} 
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`p-12 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center text-center cursor-pointer mb-6 ${
              dragOver 
                ? 'border-emerald-500 bg-emerald-500/5' 
                : 'border-[var(--border-color,rgba(255,255,255,0.15))] bg-[var(--bg-surface,#111827)] hover:border-emerald-500/40'
            }`}
          >
            <UploadCloud size={48} className="text-emerald-500 mb-3" />
            <div className="text-base font-bold text-[var(--text-primary)] mb-1">
              Drag & drop CSV file here, or click to browse
            </div>
            <div className="text-xs text-[var(--text-secondary,#94a3b8)] mb-4 max-w-md">
              Supports .csv or .txt comma-separated sheets exported from Google Sheets
            </div>
            <div className="px-5 py-2.5 rounded-xl bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/30 border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] transition-colors">
              Browse File
            </div>
          </div>
          <input 
            ref={fileRef} 
            type="file" 
            accept=".csv,.txt" 
            onChange={e => handleFile(e.target.files?.[0])} 
            className="hidden" 
          />

          {/* Google Sheets Guide */}
          <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] flex flex-col gap-3 text-xs">
            <div className="font-bold text-[var(--text-primary)] flex items-center gap-2 uppercase tracking-wide">
              <HelpCircle size={16} className="text-emerald-500" /> Google Sheets CSV Export Guide
            </div>
            <div className="flex flex-col gap-2">
              {[
                'Open your sheet on Google Sheets dashboard.',
                'Go to File menu → Download → Comma Separated Values (.csv).',
                'Upload the downloaded .csv file in the dropzone above.',
                'Map columns in the next step to import into CRM.'
              ].map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-[var(--text-secondary,#94a3b8)]">
                  <span className="text-emerald-500 font-bold">→</span> {s}
                </div>
              ))}
            </div>
            <div className="text-[11px] text-[var(--text-secondary,#64748b)] pt-2 border-t border-white/5">
              Expected columns: Name, Phone, Email, Location (exact headers are not mandatory, you can map them in Step 2).
            </div>
          </div>
        </div>
      )}

      {/* Step 2 — Mapping */}
      {step === 2 && (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary,#94a3b8)] font-bold uppercase">Rows Detected</span>
              <span className="text-xl font-black text-emerald-400">{rows.length}</span>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary,#94a3b8)] font-bold uppercase">Columns Found</span>
              <span className="text-xl font-black text-emerald-400">{headers.length}</span>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] flex flex-col justify-center">
              <span className="text-[10px] text-[var(--text-secondary,#94a3b8)] font-bold uppercase">File Name</span>
              <span className="text-xs font-bold text-amber-400 truncate">{file?.name}</span>
            </div>
          </div>

          {/* Column Mapping */}
          <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] mb-6">
            <div className="text-sm font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
              🗂️ Map Columns to CRM Properties
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: 'name', label: 'Name Column', required: false },
                { key: 'phone', label: 'Phone Column', required: false },
                { key: 'email', label: 'Email Column', required: false },
                { key: 'location', label: 'Location/City Column', required: false },
              ].map(field => (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[var(--text-secondary,#94a3b8)]">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <select 
                    value={mapping[field.key]} 
                    onChange={e => setMapping(p => ({ ...p, [field.key]: e.target.value }))} 
                    className="w-full px-3 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500/50 cursor-pointer"
                  >
                    <option value="">-- Skip Column --</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Pool Selection */}
          <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] mb-6">
            <div className="text-sm font-bold text-[var(--text-primary)] mb-3">
              🎯 Target Lead Pool
            </div>
            <div className="flex flex-wrap gap-2">
              {POOLS.map(p => (
                <button 
                  key={p} 
                  onClick={() => setPool(p)} 
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer ${
                    pool === p 
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' 
                      : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] mb-6">
            <div className="text-sm font-bold text-[var(--text-primary)] mb-3">
              👁️ Preview (First 5 Rows)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] font-bold">
                    {['Name', 'Phone', 'Email', 'Location'].map(h => (
                      <th key={h} className="py-2.5 px-3 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                      <td className="py-2.5 px-3 font-medium text-[var(--text-primary)]">{mapping.name ? row[mapping.name] : '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-[var(--text-primary)]">{mapping.phone ? row[mapping.phone] : '—'}</td>
                      <td className="py-2.5 px-3">{mapping.email ? row[mapping.email] : '—'}</td>
                      <td className="py-2.5 px-3">{mapping.location ? row[mapping.location] : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={reset} 
              className="px-5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </button>
            <button 
              onClick={doImport} 
              disabled={importing} 
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
            >
              {importing ? 'Importing...' : `Import ${rows.length} Contacts to ${pool}`}
            </button>
          </div>
        </div>
      )}

      {/* Step 3 — Done */}
      {step === 3 && result && (
        <div className="p-10 rounded-2xl bg-[var(--bg-surface,#111827)] border border-emerald-500/30 flex flex-col items-center text-center max-w-xl mx-auto shadow-2xl">
          <div className="text-4xl mb-2">🎉</div>
          <div className="text-lg font-black text-[var(--text-primary)] mb-6">Contacts Imported Successfully!</div>
          <div className="grid grid-cols-3 gap-3 w-full mb-8">
            {[
              { label: 'Imported', value: result.added, color: 'text-emerald-500 dark:text-emerald-400' },
              { label: 'Duplicates Skipped', value: result.skipped, color: 'text-amber-500 dark:text-amber-400' },
              { label: 'Destination Pool', value: pool, color: 'text-emerald-500 dark:text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex flex-col items-center justify-center">
                <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
                <div className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase mt-1 text-center">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button 
              onClick={reset} 
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
            >
              Import Another File
            </button>
            <a 
              href="/contacts" 
              className="px-5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center"
            >
              View Contacts List
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
