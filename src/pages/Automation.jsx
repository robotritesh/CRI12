import { useState, useEffect } from 'react';
import { Settings, Plus, Trash2, ArrowRight, Sparkles } from 'lucide-react';

const API = '';

const TRIGGERS = [
  { value: 'new_lead', label: 'New Lead Created' },
  { value: 'source', label: 'Lead Source is...' },
  { value: 'pool', label: 'Pool is...' },
];

const ACTIONS = [
  { value: 'assign_pool', label: 'Assign to Pool' },
  { value: 'set_status', label: 'Set Status' },
  { value: 'assign_user', label: 'Assign to User' },
];

const POOLS = ['FRESH', 'WARM', 'HOT', 'COLD', 'OUTBOUND', 'CALLBACK'];
const STATUSES = ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW UP', 'FREE TRIAL', 'NEGOTIATION', 'CONVERTED', 'LOST'];
const SOURCES = ['META_ADS', 'GOOGLE_LEAD_FORMS', 'GOOGLE_SHEETS', 'GMAIL', 'MANUAL'];

export default function Automation() {
  const [rules, setRules] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', trigger: 'new_lead', triggerValue: '', action: 'assign_pool', actionValue: 'FRESH', active: true });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    loadRules();
    fetch(`${API}/api/users`).then(r => r.json()).then(setUsers).catch(() => {});
  }, []);

  const loadRules = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/automation`);
      const data = await r.json();
      setRules(data);
    } catch {}
    setLoading(false);
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const saveRule = async () => {
    if (!form.name) return showToast('❌ Rule name required');
    setSaving(true);
    try {
      const r = await fetch(`${API}/api/automation`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await r.json();
      setRules(prev => [...prev, data.rule]);
      setShowForm(false);
      setForm({ name: '', trigger: 'new_lead', triggerValue: '', action: 'assign_pool', actionValue: 'FRESH', active: true });
      showToast('✅ Rule created!');
    } catch { showToast('❌ Save failed'); }
    setSaving(false);
  };

  const toggleRule = async (rule) => {
    try {
      await fetch(`${API}/api/automation/${rule.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !rule.active }) });
      setRules(prev => prev.map(r => r.id === rule.id ? { ...r, active: !r.active } : r));
      showToast(rule.active ? '⚠️ Rule disabled' : '✅ Rule enabled');
    } catch { showToast('❌ Failed'); }
  };

  const deleteRule = async (id) => {
    if (!confirm('Delete this rule?')) return;
    try {
      await fetch(`${API}/api/automation/${id}`, { method: 'DELETE' });
      setRules(prev => prev.filter(r => r.id !== id));
      showToast('🗑️ Rule deleted');
    } catch { showToast('❌ Failed'); }
  };

  const getActionValues = () => {
    if (form.action === 'assign_pool') return POOLS;
    if (form.action === 'set_status') return STATUSES;
    if (form.action === 'assign_user') return users.map(u => u.username || u.number);
    return [];
  };

  const getTriggerValues = () => {
    if (form.trigger === 'source') return SOURCES;
    if (form.trigger === 'pool') return POOLS;
    return [];
  };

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
            <Settings size={28} className="text-emerald-500" />
            <span>Smart Automation</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">Auto-assign, tag & route leads based on custom rules</p>
        </div>
        <button 
          onClick={() => setShowForm(true)} 
          className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
        >
          <Plus size={16} /> New Rule
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Total Rules', value: rules.length, color: 'text-emerald-500' },
          { label: 'Active', value: rules.filter(r => r.active).length, color: 'text-emerald-400' },
          { label: 'Inactive', value: rules.filter(r => !r.active).length, color: 'text-rose-500' },
        ].map(s => (
          <div key={s.label} className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-5 shadow-sm">
            <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* How it works */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 mb-8 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-emerald-500 mb-3">
          <Sparkles size={16} /> How Automation Works
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">🆕 New lead comes in</span>
          <ArrowRight size={14} className="text-emerald-500" />
          <span className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg">⚙️ Rules check trigger conditions</span>
          <ArrowRight size={14} className="text-emerald-500" />
          <span className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-lg font-bold">✅ Action applied automatically</span>
        </div>
      </div>

      {/* Rules List */}
      {loading ? (
        <div className="text-center text-slate-400 py-16 text-sm">Loading rules...</div>
      ) : rules.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Settings className="text-slate-600" size={48} />
          <h3 className="text-base font-bold text-white">No automation rules yet</h3>
          <p className="text-xs max-w-sm">Click "+ New Rule" to create your first automation</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {rules.map(rule => (
            <div 
              key={rule.id} 
              className={`bg-[var(--bg-secondary)] border rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors ${
                rule.active ? 'border-emerald-500/40 shadow-sm' : 'border-[var(--border-color)] opacity-60'
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2 h-2 rounded-full ${rule.active ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                  <span className="text-base font-extrabold text-[var(--text-primary)]">{rule.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="bg-blue-500/15 border border-blue-500/30 text-blue-400 px-2.5 py-1 rounded-full font-bold">
                    IF: {TRIGGERS.find(t => t.value === rule.trigger)?.label || rule.trigger}
                    {rule.triggerValue ? ` = ${rule.triggerValue}` : ''}
                  </span>
                  <ArrowRight size={14} className="text-slate-500" />
                  <span className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded-full font-bold">
                    THEN: {ACTIONS.find(a => a.value === rule.action)?.label || rule.action} = {rule.actionValue}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500">Created: {new Date(rule.createdAt).toLocaleDateString()}</div>
              </div>
              <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                <button 
                  onClick={() => toggleRule(rule)} 
                  className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    rule.active ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
                  }`}
                >
                  <div className="w-4 h-4 bg-white rounded-full shadow-md" />
                </button>
                <button 
                  onClick={() => deleteRule(rule.id)} 
                  className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Rule Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 max-w-lg w-full shadow-2xl flex flex-col gap-4">
            <h3 className="text-lg font-black uppercase tracking-wider flex items-center gap-2">
              <Settings size={22} className="text-emerald-500" />
              <span>New Automation Rule</span>
            </h3>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Rule Name</label>
              <input 
                value={form.name} 
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))} 
                placeholder="e.g. Auto-assign Meta leads to HOT pool" 
                className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500" 
              />
            </div>

            <div className="bg-[var(--bg-color)] border border-[var(--border-color)] p-4 rounded-xl flex flex-col gap-2">
              <div className="text-xs font-black uppercase tracking-wider text-blue-400">IF (Trigger)</div>
              <select 
                value={form.trigger} 
                onChange={e => setForm(p => ({ ...p, trigger: e.target.value, triggerValue: '' }))} 
                className="w-full py-2 px-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
              >
                {TRIGGERS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              {getTriggerValues().length > 0 && (
                <select 
                  value={form.triggerValue} 
                  onChange={e => setForm(p => ({ ...p, triggerValue: e.target.value }))} 
                  className="w-full py-2 px-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                >
                  <option value="">-- Select Value --</option>
                  {getTriggerValues().map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              )}
            </div>

            <div className="bg-[var(--bg-color)] border border-[var(--border-color)] p-4 rounded-xl flex flex-col gap-2">
              <div className="text-xs font-black uppercase tracking-wider text-emerald-400">THEN (Action)</div>
              <select 
                value={form.action} 
                onChange={e => setForm(p => ({ ...p, action: e.target.value, actionValue: '' }))} 
                className="w-full py-2 px-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
              >
                {ACTIONS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
              <select 
                value={form.actionValue} 
                onChange={e => setForm(p => ({ ...p, actionValue: e.target.value }))} 
                className="w-full py-2 px-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
              >
                <option value="">-- Select Value --</option>
                {getActionValues().map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>

            <div className="flex justify-end gap-3 mt-2">
              <button 
                onClick={() => setShowForm(false)} 
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold uppercase rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button 
                onClick={saveRule} 
                disabled={saving} 
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black uppercase rounded-xl transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Create Rule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
