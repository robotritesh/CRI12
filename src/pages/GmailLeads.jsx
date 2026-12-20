import React, { useState, useEffect } from 'react';
import { Mail, RefreshCw, Search, UserPlus, Copy, CheckCircle2, Clock, Inbox, X } from 'lucide-react';

const API = '';

export default function GmailLeads() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(null);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [selected, setSelected] = useState(null);

  useEffect(() => { loadLeads(); }, []);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/gmail/leads?t=` + Date.now(), { cache: 'no-store' });
      const data = await r.json();
      setLeads(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load Gmail leads:', err);
    }
    setLoading(false);
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const convertLead = async (lead) => {
    setConverting(lead.id);
    try {
      await fetch(`${API}/api/gmail/leads/${lead.id}/convert`, { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' } 
      });
      showToast(`✅ ${lead.name || lead.from} converted to CRM contact!`);
      await loadLeads();
      setSelected(null);
    } catch { 
      showToast('❌ Convert failed'); 
    }
    setConverting(null);
  };

  const filtered = leads.filter(l => {
    const matchSearch = !search || 
      (l.name || '').toLowerCase().includes(search.toLowerCase()) || 
      (l.from || '').toLowerCase().includes(search.toLowerCase()) || 
      (l.subject || '').toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'ALL' || 
      (filter === 'UNREAD' && l.status === 'unread') || 
      (filter === 'CONVERTED' && l.convertedToContact) || 
      (filter === 'PENDING' && !l.convertedToContact);
    return matchSearch && matchFilter;
  });

  const unread = leads.filter(l => l.status === 'unread').length;
  const converted = leads.filter(l => l.convertedToContact).length;
  const pending = leads.filter(l => !l.convertedToContact).length;

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif] flex flex-col">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] flex items-center gap-3">
            <Mail size={28} className="text-emerald-500" /> Gmail Leads
          </h1>
          <p className="text-xs text-[var(--text-secondary,#94a3b8)] font-medium mt-1">
            Convert inbox email queries directly into CRM leads
          </p>
        </div>
        <button 
          onClick={loadLeads} 
          className="h-10 px-4 rounded-xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] text-xs font-bold text-[var(--text-secondary,#94a3b8)] hover:text-white transition-colors flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Emails', value: leads.length, color: 'text-emerald-400' },
          { label: 'Unread Query', value: unread, color: 'text-red-400' },
          { label: 'Pending Convert', value: pending, color: 'text-amber-400' },
          { label: 'Converted', value: converted, color: 'text-emerald-400' },
        ].map(s => (
          <div key={s.label} className="p-4 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] flex flex-col items-center justify-center text-center">
            <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-[10px] font-bold tracking-wider text-[var(--text-secondary,#94a3b8)] uppercase mt-1">
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Webhook Box */}
      <div className="p-5 rounded-2xl bg-[var(--bg-surface,#111827)] border border-red-500/25 mb-8 flex flex-col gap-2.5">
        <div className="text-xs font-bold text-red-400 flex items-center gap-2 uppercase tracking-wide">
          <Mail size={16} /> Gmail Webhook Setup
        </div>
        <div className="text-xs text-[var(--text-secondary,#94a3b8)]">
          Configure Gmail webhook on the Integrations page. Forwarded emails will appear here automatically.
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs text-emerald-500">
          <span className="truncate">https://{typeof window !== 'undefined' ? window.location.hostname : 'localhost'}/api/gmail/webhook</span>
          <button 
            onClick={() => { 
              navigator.clipboard.writeText(`https://${window.location.hostname}/api/gmail/webhook`); 
              showToast('📋 Webhook URL Copied!'); 
            }} 
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--border-color)]/30 text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Copy size={12} /> Copy URL
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary,#64748b)] pointer-events-none" />
          <input 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            placeholder="Search by name, email, or subject..." 
            className="w-full h-11 pl-11 pr-4 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-emerald-500/50 transition-all" 
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['ALL', 'UNREAD', 'PENDING', 'CONVERTED'].map(f => (
            <button 
              key={f} 
              onClick={() => setFilter(f)} 
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer shrink-0 ${
                filter === f 
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' 
                  : 'bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Leads List */}
      {loading ? (
        <div className="p-16 text-center text-xs font-medium text-[var(--text-secondary,#94a3b8)]">
          Loading Gmail leads...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-16 text-center flex flex-col items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl">
          <Inbox className="text-[var(--text-secondary,#64748b)] mb-3" size={42} />
          <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">
            {leads.length === 0 ? 'No Gmail leads yet' : 'No matching results'}
          </h3>
          <p className="text-xs text-[var(--text-secondary,#94a3b8)] max-w-sm">
            Query emails from Google API webhook integration will automatically show up here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(lead => (
            <div 
              key={lead.id} 
              onClick={() => setSelected(lead)} 
              className={`p-5 rounded-2xl bg-[var(--bg-surface)] border transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg ${
                lead.convertedToContact 
                  ? 'border-emerald-500/30' 
                  : lead.status === 'unread' 
                    ? 'border-red-500/40 bg-red-950/10' 
                    : 'border-[var(--border-color)]'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-base">📧</span>
                  <span className="font-bold text-sm text-[var(--text-primary)] truncate">{lead.name || lead.from}</span>
                  <span className="text-xs text-[var(--text-secondary,#94a3b8)] truncate">({lead.from})</span>
                  {lead.status === 'unread' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-red-500/15 text-red-400 border border-red-500/20">
                      New Query
                    </span>
                  )}
                  {lead.convertedToContact && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                      Converted
                    </span>
                  )}
                </div>

                <div className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                  📌 {lead.subject || 'No subject'}
                </div>
                
                {lead.body && (
                  <div className="text-xs text-[var(--text-secondary,#94a3b8)] line-clamp-1 max-w-2xl">
                    {lead.body}
                  </div>
                )}
                
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary,#64748b)] mt-2">
                  <Clock size={12} />
                  <span>{lead.receivedAt ? new Date(lead.receivedAt).toLocaleString() : 'Unknown time'}</span>
                </div>
              </div>

              {!lead.convertedToContact && (
                <button 
                  onClick={e => { e.stopPropagation(); convertLead(lead); }} 
                  disabled={converting === lead.id} 
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
                >
                  <UserPlus size={14} /> {converting === lead.id ? 'Converting...' : 'Convert to Lead'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setSelected(null)}
        >
          <div 
            className="relative w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-2xl animate-in fade-in zoom-in duration-150 max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-2 uppercase tracking-wide">
                <Mail size={18} className="text-emerald-500" /> Email Lead Details
              </h3>
              <button 
                onClick={() => setSelected(null)} 
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 cursor-pointer transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs mb-4">
              <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                <span className="text-[var(--text-secondary)]">From:</span>
                <span className="text-[var(--text-primary)] font-medium">{selected.name || 'Unknown'} &lt;{selected.from}&gt;</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                <span className="text-[var(--text-secondary)]">Subject:</span>
                <span className="text-[var(--text-primary)] font-medium">{selected.subject || '(No Subject)'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                <span className="text-[var(--text-secondary)]">Date:</span>
                <span className="text-[var(--text-secondary)]">{selected.receivedAt ? new Date(selected.receivedAt).toLocaleString() : '—'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                <span className="text-[var(--text-secondary)]">Status:</span>
                <span className={selected.convertedToContact ? 'text-emerald-500 dark:text-emerald-400 font-bold' : 'text-amber-500 dark:text-amber-400 font-bold'}>
                  {selected.convertedToContact ? 'Converted to Lead' : 'Pending Action'}
                </span>
              </div>
            </div>

            {selected.body && (
              <div className="p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap flex-1 mb-4">
                {selected.body}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-color)]">
              <button 
                onClick={() => setSelected(null)} 
                className="px-4 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Close
              </button>
              {!selected.convertedToContact && (
                <button 
                  onClick={() => convertLead(selected)} 
                  disabled={converting === selected.id} 
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer transition-all hover:brightness-110 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
                >
                  <UserPlus size={14} /> {converting === selected.id ? 'Converting...' : 'Convert to Lead'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
