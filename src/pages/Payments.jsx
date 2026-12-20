import { useState, useEffect } from 'react';
import { CreditCard, Plus, RefreshCw, Search, CheckCircle, Database } from 'lucide-react';

const API = '';

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ customerName: '', customerPhone: '', customerEmail: '', amount: '', method: 'cash', description: '' });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');

  useEffect(() => { loadPayments(); }, []);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/payments`);
      const data = await r.json();
      setPayments(data);
    } catch {}
    setLoading(false);
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const savePayment = async () => {
    if (!form.customerName || !form.amount) return showToast('❌ Name & amount required');
    setSaving(true);
    try {
      await fetch(`${API}/api/payments/manual`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, amount: parseFloat(form.amount), status: 'captured', event: 'payment.manual' }) });
      await loadPayments();
      setShowForm(false);
      setForm({ customerName: '', customerPhone: '', customerEmail: '', amount: '', method: 'cash', description: '' });
      showToast('✅ Payment recorded!');
    } catch { showToast('❌ Save failed'); }
    setSaving(false);
  };

  const filtered = payments.filter(p => {
    const matchSearch = !search || (p.customerName||'').toLowerCase().includes(search.toLowerCase()) || (p.customerPhone||'').includes(search);
    const matchFilter = filter === 'ALL' || p.method === filter.toLowerCase() || (filter === 'RAZORPAY' && !p.manual) || (filter === 'MANUAL' && p.manual);
    return matchSearch && matchFilter;
  });

  const totalRevenue = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const todayRevenue = payments.filter(p => (p.createdAt||'').startsWith(new Date().toISOString().split('T')[0])).reduce((s, p) => s + (p.amount || 0), 0);
  const methodBreakdown = payments.reduce((acc, p) => { const m = p.manual ? 'Manual' : (p.method || 'online'); acc[m] = (acc[m] || 0) + (p.amount || 0); return acc; }, {});

  return (
    <div className="p-6 lg:p-10 min-h-screen bg-[var(--bg-color,#0f172a)] text-[var(--text-primary)] flex flex-col">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 py-3 px-5 bg-emerald-500 text-white rounded-xl shadow-xl font-bold text-xs tracking-wider animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] m-0 flex items-center gap-3">
            <CreditCard size={28} className="text-[#13b782]" /> Payments
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-medium">Track Razorpay & manual transaction records</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={loadPayments} className="py-2.5 px-4 bg-[var(--bg-secondary,#1e293b)] hover:bg-slate-700 text-[var(--text-primary)] border border-[var(--border-color)] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2">
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={() => setShowForm(true)} className="py-2.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shadow-md shadow-emerald-500/20">
            <Plus size={16} /> Add Payment
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Revenue', value: `₹${totalRevenue.toLocaleString()}`, color: '#10b981' },
          { label: "Today's Revenue", value: `₹${todayRevenue.toLocaleString()}`, color: '#3b82f6' },
          { label: 'Total Transactions', value: payments.length, color: '#13b782' },
          { label: 'Avg Transaction', value: payments.length > 0 ? `₹${(totalRevenue / payments.length).toFixed(0)}` : '₹0', color: '#f59e0b' },
        ].map(s => (
          <div key={s.label} className="p-5 bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl shadow-sm">
            <div className="text-2xl font-black mb-1" style={{ color: s.color }}>{s.value}</div>
            <div className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Method Breakdown */}
      {Object.keys(methodBreakdown).length > 0 && (
        <div className="bg-[var(--bg-secondary,#1e293b)] rounded-2xl p-5 mb-8 border border-[var(--border-color)]">
          <div className="text-xs text-emerald-400 font-extrabold mb-4 flex items-center gap-2 uppercase tracking-wider">
            <Database size={16} /> Revenue by Method
          </div>
          <div className="flex flex-wrap gap-4">
            {Object.entries(methodBreakdown).map(([method, amount]) => (
              <div key={method} className="bg-[var(--bg-color,#0f172a)] rounded-xl p-3 px-5 border border-[var(--border-color)] min-w-[140px]">
                <div className="text-lg font-black text-emerald-400">₹{amount.toLocaleString()}</div>
                <div className="text-xs text-[var(--text-secondary)] capitalize mt-0.5 font-bold">{method}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Razorpay Webhook Info */}
      <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-4 mb-8 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h4 className="m-0 text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-400" /> Razorpay Webhook Integration
          </h4>
          <p className="m-0 text-xs text-[var(--text-secondary)] font-mono mt-1">https://{window.location.hostname}/api/razorpay/webhook</p>
        </div>
        <button onClick={() => { navigator.clipboard.writeText(`https://${window.location.hostname}/api/razorpay/webhook`); showToast('📋 Copied!'); }} className="py-2 px-3.5 bg-[var(--bg-primary)] hover:bg-slate-500/10 text-[var(--text-primary)] border border-[var(--border-color)] rounded-lg text-xs font-bold transition-all cursor-pointer">
          Copy URL
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-xl px-4 py-2 w-72">
          <Search size={16} className="text-[var(--text-secondary)] shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or phone..." className="bg-transparent border-0 text-[var(--text-primary)] text-xs outline-none w-full placeholder:text-[var(--text-secondary)]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'MANUAL', 'RAZORPAY', 'upi', 'card', 'netbanking', 'cash'].map(f => (
            <button key={f} onClick={() => setFilter(f)} className={`px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer ${filter === f ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm' : 'bg-[var(--bg-secondary,#1e293b)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)] hover:border-emerald-500/50'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Payments Table */}
      {loading ? (
        <div className="text-center text-[var(--text-secondary)] py-16 text-sm font-bold">Loading payments...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl flex flex-col items-center">
          <CreditCard className="text-[var(--text-secondary)] opacity-40 mb-3" size={48} />
          <h3 className="m-0 text-base font-bold text-[var(--text-primary)]">{payments.length === 0 ? 'No payments yet' : 'No results found'}</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">Payments from Razorpay webhook or manual entry will appear here</p>
        </div>
      ) : (
        <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-white/[0.02]">
                {['Customer', 'Phone', 'Amount', 'Method', 'Status', 'Date'].map(h => (
                  <th key={h} className="p-4 font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id} className="border-b border-[var(--border-color)] hover:bg-white/[0.02] transition-colors">
                  <td className="p-4">
                    <div className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                      {p.customerName || 'Unknown'}
                      {p.manual && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">Manual</span>}
                    </div>
                    {p.customerEmail && <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{p.customerEmail}</div>}
                  </td>
                  <td className="p-4 text-[var(--text-primary)] font-mono">{p.customerPhone || '—'}</td>
                  <td className="p-4">
                    <span className="font-black text-emerald-400 text-sm">₹{(p.amount || 0).toLocaleString()}</span>
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-color)]">{p.method || 'online'}</span>
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {p.status || 'captured'}
                    </span>
                  </td>
                  <td className="p-4 text-[var(--text-secondary)] font-mono">{p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Payment Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-black text-[var(--text-primary)] m-0 mb-5 flex items-center gap-2">
              <CreditCard size={22} className="text-[#13b782]" /> Add Manual Payment
            </h3>
            {[
              { key: 'customerName', label: 'Customer Name', type: 'text', placeholder: 'Full name' },
              { key: 'customerPhone', label: 'Phone Number', type: 'text', placeholder: '10 digit mobile' },
              { key: 'customerEmail', label: 'Email (optional)', type: 'email', placeholder: 'email@example.com' },
              { key: 'amount', label: 'Amount (₹)', type: 'number', placeholder: '0' },
              { key: 'description', label: 'Description (optional)', type: 'text', placeholder: 'Payment for...' },
            ].map(f => (
              <div key={f.key} className="flex flex-col gap-1.5 mb-3.5">
                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">{f.label}</label>
                <input type={f.type} value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500 transition-colors" />
              </div>
            ))}
            <div className="flex flex-col gap-1.5 mb-6">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Payment Method</label>
              <select value={form.method} onChange={e => setForm(p => ({ ...p, method: e.target.value }))} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500 transition-colors">
                {['cash', 'upi', 'card', 'netbanking', 'cheque', 'other'].map(m => <option key={m} value={m}>{m.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setShowForm(false)} className="py-2.5 px-4 bg-[var(--bg-primary)] hover:bg-slate-500/10 text-[var(--text-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-bold transition-all cursor-pointer">Cancel</button>
              <button onClick={savePayment} disabled={saving} className="py-2.5 px-5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-emerald-500/20 disabled:opacity-50">
                {saving ? 'Saving...' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
