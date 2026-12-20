import { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, Search, TrendingUp } from 'lucide-react';

const API = '';

const priorityColor = (p) => p === 'HIGH' ? '#10b981' : p === 'MEDIUM' ? '#f59e0b' : '#ef4444';
const scoreColor = (s) => s >= 7 ? '#10b981' : s >= 5 ? '#f59e0b' : '#ef4444';

export default function AILeads() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const [analyzing, setAnalyzing] = useState(null);
  const [toast, setToast] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => { loadContacts(); }, []);

  const loadContacts = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/contacts`);
      const data = await r.json();
      setContacts(data);
    } catch {}
    setLoading(false);
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const bulkScore = async () => {
    setScoring(true);
    showToast('🤖 AI scoring leads...');
    try {
      const r = await fetch(`${API}/api/ai/bulk-score`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data = await r.json();
      showToast(`✅ ${data.scored} leads scored!`);
      await loadContacts();
    } catch { showToast('❌ Scoring failed'); }
    setScoring(false);
  };

  const analyzeLead = async (contact) => {
    setAnalyzing(contact.id);
    try {
      const r = await fetch(`${API}/api/ai/analyze-lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contactId: contact.id, notes: contact.notes, callSummary: contact.lastCallSummary }) });
      const data = await r.json();
      showToast(`✅ ${contact.name} analyzed! Score: ${data.analysis?.score}/10`);
      await loadContacts();
      if (selected?.id === contact.id) setSelected(data.contact);
    } catch { showToast('❌ Analysis failed'); }
    setAnalyzing(null);
  };

  const filtered = contacts.filter(c => {
    const matchSearch = !search || (c.name||'').toLowerCase().includes(search.toLowerCase()) || (c.phone||'').includes(search);
    const matchFilter = filter === 'ALL' || (filter === 'HIGH' && c.aiPriority === 'HIGH') || (filter === 'MEDIUM' && c.aiPriority === 'MEDIUM') || (filter === 'LOW' && c.aiPriority === 'LOW') || (filter === 'UNSCORED' && !c.aiScore);
    return matchSearch && matchFilter;
  });

  const scored = contacts.filter(c => c.aiScore);
  const high = contacts.filter(c => c.aiPriority === 'HIGH');
  const avgScore = scored.length > 0 ? (scored.reduce((s, c) => s + (c.aiScore||0), 0) / scored.length).toFixed(1) : 0;

  return (
    <div className="p-6 sm:p-8 min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)] flex flex-col">
      {toast && (
        <div className="fixed top-6 right-6 bg-[var(--bg-secondary)] border border-emerald-500 rounded-xl py-3 px-6 text-sm font-bold shadow-2xl z-50 animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wider flex items-center gap-2.5">
            <Sparkles size={28} className="text-emerald-500" />
            <span>AI Lead Scoring</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">Analyze lead priority automatically using AI</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={loadContacts} 
            className="px-4 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:bg-[var(--border-color)] text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button 
            onClick={bulkScore} 
            disabled={scoring} 
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            <Sparkles size={14} /> {scoring ? 'Scoring...' : 'Bulk Score All'}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {[
          { label: 'Total Leads', value: contacts.length, color: 'text-emerald-500' },
          { label: 'Scored', value: scored.length, color: 'text-blue-500' },
          { label: 'High Priority', value: high.length, color: 'text-emerald-400' },
          { label: 'Avg Score', value: `${avgScore}/10`, color: 'text-amber-500' },
          { label: 'Unscored', value: contacts.length - scored.length, color: 'text-rose-500' },
        ].map(s => (
          <div key={s.label} className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-5 shadow-sm">
            <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* AI Info Box */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 mb-8 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-emerald-500 mb-4">
          <Sparkles size={16} /> How AI Scoring Works
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: '📊', text: 'Analyzes lead details, history & activity logs' },
            { icon: '🎯', text: 'Scores 1-10 (10 indicating maximum conversion chance)' },
            { icon: '⚡', text: 'Assigns HIGH / MEDIUM / LOW action priorities' },
            { icon: '💡', text: 'Recommends next communication steps dynamically' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3 bg-[var(--bg-color)] border border-[var(--border-color)] p-3.5 rounded-xl">
              <span className="text-lg">{item.icon}</span>
              <span className="text-xs text-slate-300 leading-snug">{item.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-8">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            placeholder="Search leads by name or phone..." 
            className="w-full py-2.5 px-4 pl-10 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500" 
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['ALL', 'HIGH', 'MEDIUM', 'LOW', 'UNSCORED'].map(f => (
            <button 
              key={f} 
              onClick={() => setFilter(f)} 
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                filter === f 
                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/40' 
                  : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f === 'HIGH' ? '🟢' : f === 'MEDIUM' ? '🟡' : f === 'LOW' ? '🔴' : ''} {f}
            </button>
          ))}
        </div>
      </div>

      {/* Leads List */}
      {loading ? (
        <div className="text-center text-[var(--text-secondary)] py-16 text-sm">Loading leads...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-16 text-center text-[var(--text-secondary)] flex flex-col items-center justify-center gap-3">
          <Sparkles className="text-[var(--text-secondary)]" size={48} />
          <h3 className="text-base font-bold text-[var(--text-primary)]">No leads found</h3>
          <p className="text-xs max-w-sm">Leads from Meta, Google Forms, Sheets, or Manual entry will show up here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(c => (
            <div 
              key={c.id} 
              className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:border-emerald-500/40 transition-colors cursor-pointer" 
              onClick={() => setSelected(c)} 
              style={{ borderTop: c.aiPriority ? `4px solid ${priorityColor(c.aiPriority)}` : '' }}
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">{c.name}</h3>
                    <div className="text-xs text-sky-400 font-mono mt-0.5">{c.phone}</div>
                  </div>
                  {c.aiScore ? (
                    <div className="text-right">
                      <div className="text-xl font-black" style={{ color: scoreColor(c.aiScore) }}>{c.aiScore}</div>
                      <div className="text-[10px] text-slate-400 font-bold">/ 10</div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">Not Scored</div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  {c.aiPriority && (
                    <span 
                      className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
                      style={{ 
                        backgroundColor: `${priorityColor(c.aiPriority)}15`,
                        color: priorityColor(c.aiPriority),
                        border: `1px solid ${priorityColor(c.aiPriority)}30`
                      }}
                    >
                      {c.aiPriority} Priority
                    </span>
                  )}
                  {c.source && (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/5 border border-white/10 text-slate-400 uppercase">
                      {c.source}
                    </span>
                  )}
                </div>

                {c.aiScore && (
                  <div className="h-1.5 w-full bg-[var(--border-color)] rounded-full overflow-hidden mb-4">
                    <div className="h-full rounded-full transition-all" style={{ width: `${c.aiScore * 10}%`, backgroundColor: scoreColor(c.aiScore) }} />
                  </div>
                )}

                {c.aiSummary && <div className="text-xs text-slate-400 line-clamp-2 italic mb-4">{c.aiSummary}</div>}
              </div>

              <button 
                onClick={e => { e.stopPropagation(); analyzeLead(c); }} 
                disabled={analyzing === c.id} 
                className="w-full py-2 px-3 mt-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/20 text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles size={12} /> {analyzing === c.id ? 'Analyzing...' : 'Analyze with AI'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 max-w-lg w-full shadow-2xl">
            <h3 className="text-lg font-black uppercase tracking-wider flex items-center gap-2 mb-4">
              <Sparkles size={20} className="text-emerald-500" />
              <span>{selected.name} Analysis</span>
            </h3>
            
            <div className="flex flex-col gap-2.5 border-y border-[var(--border-color)] py-4 my-4 text-xs">
              <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Phone:</span><span className="font-mono text-[var(--text-primary)]">{selected.phone}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Assigned User:</span><span className="font-bold">{selected.assignedTo || 'Unassigned'}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Lead Pool:</span><span className="font-bold text-emerald-400">{selected.pool || 'FRESH'}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">CRM Status:</span><span className="font-bold">{selected.status || 'NEW'}</span></div>
              {selected.source && (
                <div className="flex justify-between"><span className="text-slate-400">Source:</span><span>{selected.source}</span></div>
              )}
              {selected.aiScore && (
                <div className="flex justify-between"><span className="text-slate-400">AI Conversion Score:</span><span className="font-black" style={{ color: scoreColor(selected.aiScore) }}>{selected.aiScore}/10</span></div>
              )}
              {selected.aiPriority && (
                <div className="flex justify-between"><span className="text-slate-400">Calculated Priority:</span><span className="font-black" style={{ color: priorityColor(selected.aiPriority) }}>{selected.aiPriority}</span></div>
              )}
            </div>

            {selected.aiSummary && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl text-xs text-slate-300 leading-relaxed mb-4">
                <div className="flex items-center gap-1.5 font-bold text-emerald-400 uppercase tracking-wider mb-1">
                  <TrendingUp size={14} /> AI Recommendation & Summary
                </div>
                <div>{selected.aiSummary}</div>
              </div>
            )}

            {selected.aiAnalyzedAt && (
              <div className="text-[10px] text-slate-500 text-right mb-4">
                Last evaluated: {new Date(selected.aiAnalyzedAt).toLocaleString()}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button onClick={() => setSelected(null)} className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold uppercase rounded-xl transition-colors cursor-pointer">Close</button>
              <button onClick={() => { analyzeLead(selected); }} disabled={analyzing === selected.id} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black uppercase rounded-xl transition-colors cursor-pointer">
                {analyzing === selected.id ? 'Scoring...' : 'Re-Analyze Lead'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
