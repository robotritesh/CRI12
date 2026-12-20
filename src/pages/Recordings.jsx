import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneIncoming, PhoneMissed, Play, Pause, Download } from 'lucide-react';
import '../pages/Contacts.css';

const Recordings = () => {
  const [calls, setCalls] = useState([]);
  const [playing, setPlaying] = useState(null);
  const [search, setSearch] = useState('');
  const audioRef = useRef(null);

  useEffect(() => {
    fetch('/api/calls')
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        const seen = new Set();
        const unique = [];
        for (const c of list) {
          const k = String(c.id);
          if (!seen.has(k)) {
            seen.add(k);
            unique.push(c);
          }
        }
        setCalls(unique);
      })
      .catch(err => console.error(err));
  }, []);

  const filtered = calls.filter(c =>
    (c.phone || '').includes(search) ||
    (c.agent || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.name || '').includes(search)
  );

  const handlePlay = (call) => {
    if (!call.recordingFile) return;
    const url = '/api/recordings/' + call.recordingFile;
    if (playing === call.id) {
      audioRef.current && audioRef.current.pause();
      setPlaying(null);
    } else {
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
        setPlaying(call.id);
      }
    }
  };

  const getType = (call) => {
    if (call.description === 'Missed call') return 'missed';
    if (call.type === 'INCOMING') return 'incoming';
    return 'outgoing';
  };

  return (
    <div className="p-6 lg:p-8 min-h-screen bg-[var(--bg-color)] text-[var(--text-primary)]">
      <div className="page-header mb-6">
        <h1 className="text-2xl font-black text-[var(--text-primary)] tracking-wide">CALL RECORDINGS</h1>
      </div>
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="Search by number, agent..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: '100%', padding: '10px 16px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '14px' }}
        />
      </div>
      <audio ref={audioRef} onEnded={() => setPlaying(null)} />
      <div className="card" style={{ overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Type</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Number</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Agent</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Duration</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Date/Time</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Recording</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((call, idx) => {
              const type = getType(call);
              return (
                <tr key={call.id} style={{ borderBottom: '1px solid var(--border-color)', background: idx % 2 === 0 ? 'transparent' : 'var(--bg-secondary)' }}>
                  <td style={{ padding: '12px 16px' }}>
                    {type === 'missed' && <span style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '4px' }}><PhoneMissed size={14} /> Missed</span>}
                    {type === 'incoming' && <span style={{ color: '#13b782', display: 'flex', alignItems: 'center', gap: '4px' }}><PhoneIncoming size={14} /> Incoming</span>}
                    {type === 'outgoing' && <span style={{ color: '#3b82f6', display: 'flex', alignItems: 'center', gap: '4px' }}><Phone size={14} /> Outgoing</span>}
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 600, letterSpacing: '1px' }}>
                    {(() => {
                      const raw = call.phone || call.name || '';
                      const d = String(raw).replace(/\D/g, '');
                      return d.length >= 10 ? d.slice(-10) : raw;
                    })()}
                  </td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{call.agent || 'Unknown'}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{call.duration || '00:00'}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontSize: '12px' }}>
                    {new Date(call.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {call.recordingFile ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handlePlay(call)}
                          style={{ background: playing === call.id ? '#ef4444' : '#13b782', border: 'none', borderRadius: '6px', padding: '6px 12px', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
                        >
                          {playing === call.id ? <><Pause size={12} /> Stop</> : <><Play size={12} /> Play</>}
                        </button>
                        <a href={'/api/recordings/' + call.recordingFile} download style={{ background: '#3b82f6', border: 'none', borderRadius: '6px', padding: '6px 12px', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', textDecoration: 'none' }}>
                          <Download size={12} /> Save
                        </a>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>No recording</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>No calls found</div>
        )}
      </div>
    </div>
  );
};

export default Recordings;
