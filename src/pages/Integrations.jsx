import { useState, useEffect } from 'react';
import { Link2, CheckCircle2, Copy, Settings, Activity, Mail, FileSpreadsheet, Calendar, CreditCard } from 'lucide-react';

const API = '';

const integrationsList = [
  { key: 'meta', name: 'Meta Lead Ads', color: '#1877F2', desc: 'Facebook & Instagram leads auto-capture', fields: [{ name: 'accessToken', label: 'Access Token', type: 'password' }, { name: 'pageId', label: 'Page ID', type: 'text' }], webhook: '/api/meta/webhook', verifyToken: 'demo_crm_meta_2024' },
  { key: 'google_leads', name: 'Google Lead Forms', color: '#4285F4', desc: 'Google Ads lead form submissions', fields: [{ name: 'apiKey', label: 'API Key', type: 'password' }], webhook: '/api/google/leads/webhook' },
  { key: 'gmail', name: 'Gmail', color: '#EA4335', desc: 'Email leads auto-capture from Gmail', fields: [{ name: 'email', label: 'Gmail Address', type: 'email' }, { name: 'appPassword', label: 'App Password', type: 'password' }], webhook: '/api/gmail/webhook' },
  { key: 'sheets', name: 'Google Sheets', color: '#34A853', desc: 'Bulk import contacts from Google Sheets', fields: [{ name: 'spreadsheetId', label: 'Spreadsheet ID', type: 'text' }, { name: 'apiKey', label: 'API Key', type: 'password' }] },
  { key: 'calendar', name: 'Google Calendar', color: '#FBBC04', desc: 'Sync follow-ups to Google Calendar', fields: [{ name: 'calendarId', label: 'Calendar ID', type: 'text' }, { name: 'apiKey', label: 'API Key', type: 'password' }] },
  { key: 'razorpay', name: 'Razorpay', color: '#3395FF', desc: 'Payment tracking & auto-update leads', fields: [{ name: 'keyId', label: 'Key ID', type: 'text' }, { name: 'secret', label: 'Secret Key', type: 'password' }], webhook: '/api/razorpay/webhook' },
  { key: 'whatsapp', name: 'WhatsApp Business', color: '#25D366', desc: 'WhatsApp messaging & lead capture', fields: [{ name: 'accessToken', label: 'Access Token', type: 'password' }, { name: 'phoneNumberId', label: 'Phone Number ID', type: 'text' }], webhook: '/api/whatsapp/webhook', verifyToken: 'demo_crm_whatsapp_2024' },
];

const getIntegrationIcon = (key, color) => {
  const size = 22;
  switch (key) {
    case 'meta':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" style={{ fill: color }} />
        </svg>
      );
    case 'google_leads':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
          <path d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.179 4.114-3.41 0-6.173-2.763-6.173-6.173s2.763-6.173 6.173-6.173c1.554 0 2.969.577 4.053 1.528l3.1-3.1C19.167 2.007 15.9 1 12.24 1 5.938 1 .828 6.11.828 12.41s5.11 11.41 11.412 11.41c7.228 0 11.849-5.076 11.849-12.073 0-.67-.06-1.31-.17-1.937H12.24z" style={{ fill: color }} />
        </svg>
      );
    case 'gmail':
      return <Mail size={size} style={{ color }} />;
    case 'sheets':
      return <FileSpreadsheet size={size} style={{ color }} />;
    case 'calendar':
      return <Calendar size={size} style={{ color }} />;
    case 'razorpay':
      return <CreditCard size={size} style={{ color }} />;
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.66.986 3.288 1.48 4.887 1.48 5.275 0 9.56-4.288 9.564-9.568.002-2.559-1.002-4.965-2.83-6.79-1.826-1.825-4.254-2.83-6.82-2.83-5.276 0-9.562 4.287-9.566 9.567-.002 1.713.483 3.393 1.406 4.886l-.993 3.626 3.73-.978zM17.476 14.39c-.298-.15-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" style={{ fill: color }} />
        </svg>
      );
    default:
      return <Link2 size={size} style={{ color }} />;
  }
};

export default function Integrations() {
  const [integrations, setIntegrations] = useState({});
  const [activeModal, setActiveModal] = useState(null);
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/integrations`).then(r => r.json()).then(setIntegrations).catch(() => {});
    fetch(`${API}/api/analytics/overview`).then(r => r.json()).then(setAnalytics).catch(() => {});
  }, []);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const openModal = (intg) => {
    setActiveModal(intg);
    setFormData(integrations[intg.key] || {});
  };

  const saveIntegration = async () => {
    setSaving(true);
    try {
      await fetch(`${API}/api/integrations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [activeModal.key]: { ...formData, enabled: true } }) });
      setIntegrations(prev => ({ ...prev, [activeModal.key]: { ...formData, enabled: true } }));
      showToast(`✅ ${activeModal.name} connected!`);
      setActiveModal(null);
    } catch { showToast('❌ Save failed'); }
    setSaving(false);
  };

  const toggleIntegration = async (key, current) => {
    const updated = { ...integrations[key], enabled: !current };
    await fetch(`${API}/api/integrations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: updated }) });
    setIntegrations(prev => ({ ...prev, [key]: updated }));
    showToast(updated.enabled ? '✅ Enabled' : '⚠️ Disabled');
  };

  const copyWebhook = (path) => {
    const url = `https://${window.location.hostname}${path}`;
    navigator.clipboard.writeText(url).then(() => showToast('📋 Webhook URL copied!'));
  };

  const serverIP = window.location.hostname;

  return (
    <div className="p-6 lg:p-10 min-h-screen bg-[var(--bg-color,#0f172a)] text-[var(--text-primary)] flex flex-col">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 py-3 px-5 bg-emerald-500 text-white rounded-xl shadow-xl font-bold text-xs tracking-wider animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black text-[var(--text-primary)] m-0 flex items-center gap-3">
          <Link2 size={28} className="text-[#13b782]" /> Integrations
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1 font-medium">Connect external platforms to auto-capture leads into CRM</p>
      </div>

      {/* Analytics Bar */}
      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {[
            { label: 'Total Leads', value: analytics.totalLeads, color: '#13b782' },
            { label: 'Meta Ads', value: analytics.sourceBreakdown?.META_ADS || 0, color: '#1877F2' },
            { label: 'Google Forms', value: analytics.sourceBreakdown?.GOOGLE_LEAD_FORMS || 0, color: '#4285F4' },
            { label: 'Sheets Import', value: analytics.sourceBreakdown?.GOOGLE_SHEETS || 0, color: '#34A853' },
            { label: 'Gmail', value: analytics.sourceBreakdown?.GMAIL || 0, color: '#EA4335' },
            { label: 'Revenue', value: `₹${analytics.totalRevenue || 0}`, color: '#3395FF' },
          ].map(s => (
            <div key={s.label} className="bg-[var(--bg-secondary,#1e293b)] rounded-2xl p-4 border border-[var(--border-color)] shadow-sm hover:-translate-y-0.5 transition-all">
              <div className="text-2xl font-black mb-1" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Webhook Info Box */}
      <div className="bg-[var(--bg-secondary)] rounded-2xl p-5 mb-8 border border-[var(--border-color)] flex flex-col gap-2 shadow-sm">
        <div className="text-xs text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-2 uppercase tracking-wider">
          <Activity size={16} /> Your Webhook Base URL
        </div>
        <div className="bg-slate-100 dark:bg-[var(--bg-color)] rounded-xl p-3 font-mono text-xs text-emerald-600 dark:text-emerald-400 border border-[var(--border-color)] overflow-x-auto select-all">
          https://{serverIP}/api/
        </div>
        <div className="text-xs text-[var(--text-secondary)]">
          Use this base URL when setting up webhooks in Meta, Google, Razorpay dashboards
        </div>
      </div>

      {/* Integrations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {integrationsList.map(intg => {
          const config = integrations[intg.key] || {};
          const isConnected = config.enabled && (config.accessToken || config.apiKey || config.keyId || config.email || config.spreadsheetId || config.calendarId);
          return (
            <div key={intg.key} className={`bg-[var(--bg-secondary,#1e293b)] border rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:shadow-lg transition-all ${isConnected ? 'border-emerald-500/50 shadow-emerald-500/5' : 'border-[var(--border-color)]'}`}>
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center border" style={{ backgroundColor: `${intg.color}15`, borderColor: `${intg.color}30` }}>
                      {getIntegrationIcon(intg.key, intg.color)}
                    </div>
                    <div>
                      <div className="font-extrabold text-sm text-[var(--text-primary)]">{intg.name}</div>
                      <div className={`text-xs font-bold tracking-wide mt-0.5 ${isConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                        {isConnected ? '● Connected' : '○ Not connected'}
                      </div>
                    </div>
                  </div>
                  {isConnected && (
                    <div 
                      onClick={() => toggleIntegration(intg.key, config.enabled)} 
                      className={`w-11 h-6 rounded-full p-1 cursor-pointer transition-colors relative flex items-center ${config.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} 
                      style={{ backgroundColor: config.enabled ? intg.color : '' }}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full transition-transform ${config.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">{intg.desc}</p>
                {intg.webhook && isConnected && (
                  <div className="bg-slate-100 dark:bg-[var(--bg-color)] p-2 px-3 rounded-xl border border-[var(--border-color)] flex items-center justify-between text-xs font-mono text-[var(--text-secondary)] mb-2.5">
                    <span className="truncate">...{intg.webhook}</span>
                    <button onClick={() => copyWebhook(intg.webhook)} className="ml-2 px-2.5 py-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-bold uppercase transition-colors cursor-pointer shrink-0">
                      Copy
                    </button>
                  </div>
                )}
                {intg.verifyToken && isConnected && (
                  <div className="text-[11px] text-[var(--text-secondary)] bg-slate-100 dark:bg-[var(--bg-color)] p-2 px-3 rounded-xl border border-[var(--border-color)] mb-4">
                    Verify Token: <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{intg.verifyToken}</span>
                  </div>
                )}
              </div>
              <button 
                onClick={() => openModal(intg)} 
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-black tracking-wider uppercase transition-all cursor-pointer mt-4 shadow-sm ${isConnected ? 'bg-slate-100 dark:bg-[var(--bg-color)] hover:bg-slate-200 dark:hover:bg-slate-800 text-[var(--text-primary)] border border-[var(--border-color)]' : 'text-white hover:opacity-90'}`} 
                style={{ backgroundColor: !isConnected ? intg.color : '' }}
              >
                {isConnected ? 'Configure' : 'Connect'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {activeModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center border" style={{ backgroundColor: `${activeModal.color}15`, borderColor: `${activeModal.color}30` }}>
                {getIntegrationIcon(activeModal.key, activeModal.color)}
              </div>
              <div>
                <h3 className="m-0 text-base font-black text-[var(--text-primary)]">{activeModal.name}</h3>
                <p className="m-0 text-xs text-[var(--text-secondary)]">{activeModal.desc}</p>
              </div>
            </div>
            {activeModal.fields.map(field => (
              <div key={field.name} className="flex flex-col gap-1.5 mb-3.5">
                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">{field.label}</label>
                <input type={field.type} value={formData[field.name] || ''} onChange={e => setFormData(p => ({ ...p, [field.name]: e.target.value }))} className="w-full bg-slate-50 dark:bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500 transition-colors" />
              </div>
            ))}
            {activeModal.webhook && (
              <div className="bg-slate-50 dark:bg-[var(--bg-color)] rounded-xl p-3 border border-[var(--border-color)] my-3.5">
                <div className="text-[10px] text-[var(--text-secondary)] mb-1 uppercase font-bold">Webhook URL (paste in {activeModal.name} dashboard):</div>
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-mono break-all font-semibold">https://{serverIP}{activeModal.webhook}</div>
                {activeModal.verifyToken && <div className="text-[11px] text-[var(--text-secondary)] mt-1.5">Verify Token: <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">{activeModal.verifyToken}</span></div>}
              </div>
            )}
            <div className="flex items-center justify-end gap-3 pt-3">
              <button onClick={() => setActiveModal(null)} className="py-2.5 px-4 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer">Cancel</button>
              <button onClick={saveIntegration} disabled={saving} className="py-2.5 px-5 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md disabled:opacity-50" style={{ backgroundColor: activeModal.color }}>
                {saving ? 'Saving...' : 'Save & Connect'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
