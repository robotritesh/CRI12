import React, { useState, useEffect } from 'react';
import { TrendingUp, Users, PhoneCall, UserCheck, Gift, ShoppingCart, RefreshCw, ArrowRight } from 'lucide-react';

const STAGES = [
  {
    key: 'NEW',
    label: 'New Leads',
    icon: <Users size={20} />,
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.1)',
    border: 'rgba(59,130,246,0.3)',
    match: c => !c.status || c.status === '' || c.status === 'NEW' || c.status === 'UNREAD',
    desc: 'Freshly allocated, not yet contacted'
  },
  {
    key: 'CONTACTED',
    label: 'Contacted',
    icon: <PhoneCall size={20} />,
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.1)',
    border: 'rgba(245,158,11,0.3)',
    match: c => ['NPC', 'VOICE MAIL', 'SWITCH OFF', 'BUSY TONE', 'NOT REACHABLE', 'CALL CUT', 'CALL BACK'].includes(c.status),
    desc: 'Dialed but pending response'
  },
  {
    key: 'INTERESTED',
    label: 'Interested',
    icon: <UserCheck size={20} />,
    color: '#8b5cf6',
    bg: 'rgba(139,92,246,0.1)',
    border: 'rgba(139,92,246,0.3)',
    match: c => c.status === 'INTERESTED' || c.status === 'FOLLOW UP',
    desc: 'Expressed interest or scheduled callback'
  },
  {
    key: 'FREE_TRIAL',
    label: 'Free Trial',
    icon: <Gift size={20} />,
    color: '#06b6d4',
    bg: 'rgba(6,182,212,0.1)',
    border: 'rgba(6,182,212,0.3)',
    match: c => c.status === 'FREE TRIAL' || c.status === 'FREE TRIAL EXPIRED',
    desc: 'Active or recently expired trial'
  },
  {
    key: 'CONVERTED',
    label: 'Converted',
    icon: <ShoppingCart size={20} />,
    color: '#13b782',
    bg: 'rgba(19,183,130,0.1)',
    border: 'rgba(19,183,130,0.3)',
    match: c => c.status === 'SALES ORDER' || c.status === 'ACCOUNT OPEN' || c.status === 'CONVERTED',
    desc: 'Sales order raised or account opened'
  },
];

const LOST_STATUSES = ['NOT INTERESTED', 'DND'];

export default function Pipeline() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const username = currentUser?.username || '';
  const isAdmin = currentUser?.status?.toUpperCase() === 'ADMIN';

  const fetchContacts = (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        const all = Array.isArray(data) ? data : [];
        // Non-admin users only see their own leads
        setContacts(isAdmin ? all : all.filter(c =>
          c.assignedTo && c.assignedTo.trim().toUpperCase() === username.trim().toUpperCase()
        ));
      })
      .catch(() => setContacts([]))
      .finally(() => { setLoading(false); setRefreshing(false); });
  };

  useEffect(() => { fetchContacts(); }, []);

  const total = contacts.length;
  const lostCount = contacts.filter(c => LOST_STATUSES.includes(c.status)).length;

  const stageCounts = STAGES.map(s => ({
    ...s,
    count: contacts.filter(s.match).length,
    pct: total > 0 ? Math.round((contacts.filter(s.match).length / total) * 100) : 0
  }));

  return (
    <div style={{ padding: '32px', maxWidth: '1200px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
            <TrendingUp size={28} color="#13b782" />
            <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
              SALES PIPELINE
            </h1>
          </div>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '12px', fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' }}>
            Lead Progression Overview — {isAdmin ? 'All Users' : username.toUpperCase()}
          </p>
        </div>
        <button
          onClick={() => fetchContacts(true)}
          disabled={refreshing}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
        >
          <RefreshCw size={14} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
          REFRESH
        </button>
      </div>

      {/* Summary Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '32px' }}>
        {[
          { label: 'Total Leads', value: total, color: '#3b82f6' },
          { label: 'Converted', value: stageCounts.find(s => s.key === 'CONVERTED')?.count || 0, color: '#13b782' },
          { label: 'Lost / DND', value: lostCount, color: '#ef4444' },
        ].map(item => (
          <div key={item.label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '6px' }}>{item.label}</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, color: item.color }}>{item.value}</div>
            </div>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: `${item.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: item.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Pipeline Stages */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 700, letterSpacing: '2px' }}>
          LOADING PIPELINE DATA...
        </div>
      ) : (
        <>
          {/* Funnel Flow */}
          <div style={{ display: 'flex', alignItems: 'stretch', gap: '4px', marginBottom: '32px' }}>
            {stageCounts.map((stage, i) => (
              <React.Fragment key={stage.key}>
                <div style={{ flex: 1, background: stage.bg, border: `1px solid ${stage.border}`, borderRadius: '12px', padding: '20px 16px', textAlign: 'center' }}>
                  <div style={{ color: stage.color, marginBottom: '8px', display: 'flex', justifyContent: 'center' }}>{stage.icon}</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: stage.color, marginBottom: '4px' }}>{stage.count}</div>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '4px' }}>{stage.label}</div>
                  <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: 600 }}>{stage.desc}</div>
                  {/* Progress bar */}
                  <div style={{ marginTop: '12px', height: '4px', background: 'var(--border-color)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${stage.pct}%`, background: stage.color, borderRadius: '2px', transition: 'width 0.6s ease' }} />
                  </div>
                  <div style={{ fontSize: '9px', color: stage.color, fontWeight: 800, marginTop: '4px' }}>{stage.pct}%</div>
                </div>
                {i < stageCounts.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
                    <ArrowRight size={16} />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Stage Detail Table */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px', overflow: 'hidden' }}>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '1.5px', textTransform: 'uppercase' }}>Stage Breakdown</span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  {['Stage', 'Count', 'Share', 'Progress'].map(h => (
                    <th key={h} style={{ padding: '12px 24px', textAlign: 'left', fontSize: '10px', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '1px', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stageCounts.map(stage => (
                  <tr key={stage.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '14px 24px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ color: stage.color }}>{stage.icon}</div>
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '13px' }}>{stage.label}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{stage.desc}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 24px', fontWeight: 900, color: stage.color, fontSize: '18px' }}>{stage.count}</td>
                    <td style={{ padding: '14px 24px', fontWeight: 700, color: 'var(--text-secondary)', fontSize: '13px' }}>{stage.pct}%</td>
                    <td style={{ padding: '14px 24px', width: '200px' }}>
                      <div style={{ height: '6px', background: 'var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${stage.pct}%`, background: stage.color, borderRadius: '3px', transition: 'width 0.6s ease' }} />
                      </div>
                    </td>
                  </tr>
                ))}
                {/* Lost row */}
                <tr>
                  <td style={{ padding: '14px 24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ color: '#ef4444' }}><Users size={20} /></div>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '13px' }}>Lost / DND</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Not interested or do not disturb</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 24px', fontWeight: 900, color: '#ef4444', fontSize: '18px' }}>{lostCount}</td>
                  <td style={{ padding: '14px 24px', fontWeight: 700, color: 'var(--text-secondary)', fontSize: '13px' }}>{total > 0 ? Math.round((lostCount / total) * 100) : 0}%</td>
                  <td style={{ padding: '14px 24px', width: '200px' }}>
                    <div style={{ height: '6px', background: 'var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${total > 0 ? Math.round((lostCount / total) * 100) : 0}%`, background: '#ef4444', borderRadius: '3px' }} />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
