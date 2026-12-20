import React, { useState, useEffect, useRef } from 'react';
import { Mic, Play, Pause, Download, PhoneIncoming, PhoneOutgoing, Calendar, Radio, Search, ChevronDown, Trash2 } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import sipService from '../services/sipService';
import Pagination from '../components/Pagination';

const SearchableSelect = ({ value, onChange, options }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => 
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
    opt.value.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedOption = options.find(o => o.value === value) || options[0] || { label: 'Select...' };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '200px', display: 'inline-block' }}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{ height: '42px', borderRadius: '12px', padding: '0 16px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedOption.label}</span>
        <ChevronDown size={14} style={{ marginLeft: '8px', flexShrink: 0 }} />
      </div>
      
      {isOpen && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', zIndex: 1000, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
          <div style={{ padding: '8px', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-primary)', borderRadius: '6px', padding: '6px 8px' }}>
              <Search size={14} style={{ color: 'var(--text-secondary)', marginRight: '8px' }} />
              <input 
                autoFocus
                type="text" 
                placeholder="Search users..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', outline: 'none', width: '100%', fontSize: '0.8rem' }}
              />
            </div>
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filteredOptions.map(opt => (
              <div 
                key={opt.value}
                onClick={() => { onChange(opt.value); setIsOpen(false); setSearchTerm(''); }}
                style={{ padding: '10px 16px', cursor: 'pointer', fontSize: '0.8rem', backgroundColor: value === opt.value ? 'var(--bg-primary)' : 'transparent', transition: 'background-color 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-primary)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = value === opt.value ? 'var(--bg-primary)' : 'transparent'}
              >
                {opt.label}
              </div>
            ))}
            {filteredOptions.length === 0 && (
              <div style={{ padding: '10px 16px', fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center' }}>No matches found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const VoiceBox = () => {
  const [selectedUser, setSelectedUser] = useState('ALL');
  const [calls, setCalls] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [contacts, setContacts] = useState([]);
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [allUsers, setAllUsers] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const { loggedUser, selectedManagerFilter, setSelectedManagerFilter, managers, subordinateMap = {}, subordinateUsernamesMap = {} } = useOutletContext() || {};

  const getLocalToday = () => {
    const d = new Date();
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
  };

  const handleSetToday = () => {
    const today = getLocalToday();
    setStartDate(today);
    setEndDate(today);
  };

  const handleSetAll = () => {
    setStartDate('');
    setEndDate('');
  };

  const isTodayActive = startDate === getLocalToday() && endDate === getLocalToday();
  const isAllTimeActive = !startDate && !endDate;

  const btnActiveStyle = { height: '42px', padding: '0 16px', background: 'rgba(19, 183, 130, 0.1)', color: '#13b782', border: '1px solid rgba(19, 183, 130,0.3)', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' };
  const btnInactiveStyle = { height: '42px', padding: '0 16px', background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' };

  const fetchCalls = () => {
    fetch('/api/calls')
      .then(res => res.json())
      .then(data => {
        const safeData = Array.isArray(data) ? data : [];
        const seenIds = new Set();
        const uniqueCalls = [];
        for (const c of safeData) {
          const idKey = String(c.id);
          if (!seenIds.has(idKey)) {
            seenIds.add(idKey);
            uniqueCalls.push(c);
          }
        }
        let filteredCalls = uniqueCalls.filter(c => c.duration && c.duration !== '00:00' && c.duration !== '00:00:00' && c.description !== 'Missed call');
        
        const isAdmin = loggedUser && (loggedUser.username === 'Admin' || loggedUser.role === 'admin' || (loggedUser.status || '').toUpperCase() === 'ADMIN');
        const userRole = (loggedUser?.status || '').trim().toUpperCase();
        const isManagerOrTl = ['TEAM LEADER', 'MANAGER', 'ASSISTANT MANAGER', 'JR. ASSISTANT MANAGER'].includes(userRole);

        // Filter calls based on role permissions
        if (!isAdmin) {
          if (isManagerOrTl) {
            const teamMembers = (subordinateUsernamesMap[loggedUser.username] || []).map(u => u.trim().toLowerCase());
            filteredCalls = filteredCalls.filter(c => {
              const agentNorm = (c.agent || '').trim().toLowerCase();
              return agentNorm === loggedUser.username.trim().toLowerCase() || teamMembers.includes(agentNorm);
            });
          } else {
            filteredCalls = filteredCalls.filter(c => (c.agent || '').trim().toLowerCase() === loggedUser.username.trim().toLowerCase());
          }
        }

        setCalls(filteredCalls);
      })
      .catch(err => console.error(err));
  };

  const fetchContacts = () => {
    fetch('/api/contacts')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setContacts(data);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => {
    fetchCalls();
    fetchContacts();
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setAllUsers(data);
      })
      .catch(err => console.error('Failed to fetch users:', err));
    window.addEventListener('callsUpdated', fetchCalls);
    window.addEventListener('contactsUpdated', fetchContacts);
    window.addEventListener('recordingUploaded', fetchCalls);
    // Auto refresh every 10 seconds for live recordings
    const autoRefresh = setInterval(fetchCalls, 10000);
    return () => {
      window.removeEventListener('callsUpdated', fetchCalls);
      window.removeEventListener('contactsUpdated', fetchContacts);
      window.removeEventListener('recordingUploaded', fetchCalls);
      clearInterval(autoRefresh);
    };
  }, []);

  const handlePlay = (call) => {
    if (playingId === call.id) {
      if (audioRef.current) audioRef.current.pause();
      setPlayingId(null);
    } else {
      setPlayingId(call.id);
      if (audioRef.current) {
        const audioSrc = call.recordingFile ? `/api/recordings/${call.recordingFile}` : null;
        if (!audioSrc) { setPlayingId(null); return; }
        audioRef.current.src = audioSrc;
        audioRef.current.load();
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(e => console.error('Audio play failed:', e));
      }
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      setAudioProgress(audioRef.current.currentTime);
    }
  };
  
  const handleAudioEnded = () => {
    setPlayingId(null);
    setAudioProgress(0);
  };
  
  const formatAudioTime = (seconds) => {
    if (isNaN(seconds)) return "00:00";
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const parseDuration = (durStr) => {
    if (!durStr) return 0;
    const parts = durStr.split(':');
    if (parts.length === 2) {
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    }
    return 0;
  };

  const bufferToWav = (audioBuffer) => {
    const numOfChan = audioBuffer.numberOfChannels;
    const length = audioBuffer.length * numOfChan * 2 + 44;
    const buffer = new ArrayBuffer(length);
    const view = new DataView(buffer);
    const channels = [];
    let sampleRate = audioBuffer.sampleRate;
    let offset = 0;
    let pos = 0;

    // Write WAV header
    const setUint16 = (data) => {
      view.setUint16(pos, data, true);
      pos += 2;
    };

    const setUint32 = (data) => {
      view.setUint32(pos, data, true);
      pos += 4;
    };

    // RIFF identifier
    setUint32(0x46464952); // "RIFF"
    // File length minus RIFF identifier length
    setUint32(length - 8);
    // RIFF type
    setUint32(0x45564157); // "WAVE"
    // Format chunk identifier
    setUint32(0x20746d66); // "fmt "
    // Format chunk length
    setUint32(16);
    // Sample format (raw PCM = 1)
    setUint16(1);
    // Channel count
    setUint16(numOfChan);
    // Sample rate
    setUint32(sampleRate);
    // Byte rate = sampleRate * numOfChan * bytesPerSample
    setUint32(sampleRate * numOfChan * 2);
    // Block align = numOfChan * bytesPerSample
    setUint16(numOfChan * 2);
    // Bits per sample
    setUint16(16);
    // Data chunk identifier
    setUint32(0x61746164); // "data"
    // Chunk length
    setUint32(length - pos - 4);

    // Write interleaved audio data
    for (let i = 0; i < numOfChan; i++) {
      channels.push(audioBuffer.getChannelData(i));
    }

    while (pos < length) {
      for (let i = 0; i < numOfChan; i++) {
        let sample = Math.max(-1, Math.min(1, channels[i][offset]));
        // Convert to 16-bit signed PCM
        sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(pos, sample, true);
        pos += 2;
      }
      offset++;
    }

    return new Blob([buffer], { type: 'audio/wav' });
  };

  const handleDownload = async (call) => {
    const audioUrl = call.recordingFile 
      ? `/api/recordings/${call.recordingFile}` 
      : 'https://upload.wikimedia.org/wikipedia/commons/1/1f/Armstrong_Small_Step.ogg';

    try {
      const response = await fetch(audioUrl);
      if (!response.ok) throw new Error("Recording file not found on server.");
      
      const arrayBuffer = await response.arrayBuffer();
      
      // Decode audio data using browser's AudioContext
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      
      audioCtx.decodeAudioData(arrayBuffer, (audioBuffer) => {
        const wavBlob = bufferToWav(audioBuffer);
        const url = URL.createObjectURL(wavBlob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = call.recordingFile ? `${call.id}.wav` : 'armstrong.wav';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        audioCtx.close();
      }, (err) => {
        console.error("Audio decoding failed, downloading raw file:", err);
        // Fallback: download raw WebM if decoding fails
        const a = document.createElement('a');
        a.href = audioUrl;
        a.download = call.recordingFile ? `${call.id}.webm` : 'armstrong.ogg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        audioCtx.close();
      });
    } catch (e) {
      console.warn("Failed to download/convert audio, opening in new tab:", e);
      window.open(audioUrl, '_blank');
    }
  };

  const visibleCalls = calls.filter(call => {
    if (selectedUser && selectedUser !== 'ALL') {
      if ((call.agent || '').trim().toLowerCase() !== selectedUser.trim().toLowerCase()) {
        return false;
      }
    }

    if (!startDate && !endDate) return true;
    
    // For dummy data (id < 100000), default to today so they always show
    const callTime = call.timestamp || (call.id > 100000 ? call.id : Date.now());
    const d = new Date(callTime);
    const offset = d.getTimezoneOffset() * 60000;
    const callDateStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
    
    let pass = true;
    if (startDate) pass = pass && callDateStr >= startDate;
    if (endDate) pass = pass && callDateStr <= endDate;
    return pass;
  });

  const playingCall = calls.find(c => c.id === playingId);
  const playingDurationSecs = playingCall ? parseDuration(playingCall.duration) : 8;
  const scaledProgress = audioProgress;

  const isAdmin = loggedUser && (loggedUser.username === 'Admin' || loggedUser.role === 'admin' || (loggedUser.status || '').toUpperCase() === 'ADMIN');
  const userRole = (loggedUser?.status || '').trim().toUpperCase();
  const isManagerOrTl = ['TEAM LEADER', 'MANAGER', 'ASSISTANT MANAGER', 'JR. ASSISTANT MANAGER'].includes(userRole);

  // Compute selectable users for the selector dropdown
  const getSelectableUsers = () => {
    if (isAdmin) {
      return [
        { label: '-- SELECT USER --', value: 'ALL' },
        ...allUsers.map(u => ({ label: u.username.toUpperCase(), value: u.username }))
      ];
    } else if (isManagerOrTl && loggedUser) {
      const mySubordinates = (subordinateUsernamesMap[loggedUser.username] || []).map(name => {
        const found = allUsers.find(u => (u.username || '').trim().toLowerCase() === name.trim().toLowerCase());
        return found ? { label: found.username.toUpperCase(), value: found.username } : { label: name.toUpperCase(), value: name };
      });
      return [
        { label: '-- SELECT USER --', value: 'ALL' },
        { label: `MYSELF (${loggedUser.username.toUpperCase()})`, value: loggedUser.username },
        ...mySubordinates
      ];
    }
    return [];
  };

  const dropdownOptions = getSelectableUsers();

  const paginatedCalls = visibleCalls.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage);
  const visibleIds = paginatedCalls.map(c => c.id);
  const isAllSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
  const isSomeSelected = visibleIds.some(id => selectedIds.has(id));

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (isAllSelected) {
        visibleIds.forEach(id => next.delete(id));
      } else {
        visibleIds.forEach(id => next.add(id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    const idsToDelete = Array.from(selectedIds);
    if (idsToDelete.length === 0 || isDeleting) return;
    if (!window.confirm(`Delete ${idsToDelete.length} selected voice recording(s)?`)) return;

    setIsDeleting(true);
    try {
      if (playingId && selectedIds.has(playingId)) {
        if (audioRef.current) audioRef.current.pause();
        setPlayingId(null);
      }

      const results = await Promise.all(
        idsToDelete.map(id =>
          fetch(`/api/calls/${encodeURIComponent(id)}`, { method: 'DELETE' })
            .then(res => (res.ok ? id : null))
            .catch(() => null)
        )
      );

      const deletedSet = new Set(results.filter(Boolean).map(String));
      if (deletedSet.size > 0) {
        setCalls(prev => prev.filter(c => !deletedSet.has(String(c.id))));
        setSelectedIds(prev => {
          const next = new Set(prev);
          deletedSet.forEach(id => {
            next.delete(id);
            next.delete(Number(id));
          });
          return next;
        });
        window.dispatchEvent(new Event('callsUpdated'));
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-content" style={{ animation: 'fadeIn 0.3s ease' }}>
      <audio 
        ref={audioRef} 
        onTimeUpdate={handleAudioTimeUpdate} 
        onEnded={handleAudioEnded} 
        style={{ display: 'none' }} 
      />
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div className="lead-terminal-header">
            <div className="terminal-title-area">
              <h1>VOICE BOX</h1>
              <div className="terminal-subtitle">VOICE RECORDINGS</div>
            </div>
          </div>
        </div>
        
        <div className="status-filters">
          <div className="date-picker-wrapper" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {dropdownOptions.length > 0 && (
              <SearchableSelect 
                value={selectedUser}
                onChange={setSelectedUser}
                options={dropdownOptions}
              />
            )}
            
            <button onClick={handleSetToday} style={isTodayActive ? btnActiveStyle : btnInactiveStyle}>TODAY</button>
            <button onClick={handleSetAll} style={isAllTimeActive ? btnActiveStyle : btnInactiveStyle}>ALL TIME</button>
            
            <div className="relative flex items-center gap-2 bg-[var(--bg-secondary,#1e293b)] rounded-xl px-3.5 h-[42px] border border-[var(--border-color)] ml-2">
              <Calendar size={16} className="text-[var(--text-secondary)] shrink-0" />
              <input type="date" className="bg-transparent border-0 text-[var(--text-secondary)] font-bold text-xs outline-none w-28 cursor-pointer" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <span style={{ color: 'var(--text-secondary)', fontWeight: '800' }}>-</span>
            <div className="relative flex items-center gap-2 bg-[var(--bg-secondary,#1e293b)] rounded-xl px-3.5 h-[42px] border border-[var(--border-color)]">
              <Calendar size={16} className="text-[var(--text-secondary)] shrink-0" />
              <input type="date" className="bg-transparent border-0 text-[var(--text-secondary)] font-bold text-xs outline-none w-28 cursor-pointer" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={isDeleting}
                className="h-[42px] px-4 rounded-xl bg-rose-500/15 hover:bg-rose-600 text-rose-500 hover:text-white border border-rose-500/30 text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 ml-1"
                title="Delete selected voice recordings"
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Deleting...' : `Delete (${selectedIds.size})`}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="crm-table">
            <thead>
              <tr>
                <th style={{ width: '44px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected && !isAllSelected; }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                    title="Select all on this page"
                  />
                </th>
                <th>CALL MANIFEST</th>
                <th>NODE TARGET</th>
                <th>PROTOCOL STATUS</th>
                <th>DURATION</th>
                <th>RECORDING</th>
                <th>SECURITY / AGENT</th>
                <th>TIMESTAMP</th>
              </tr>
            </thead>
            <tbody>
              {visibleCalls.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '64px', color: 'var(--text-secondary)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                      <Radio size={32} style={{ opacity: 0.5 }} />
                      <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '2px', textTransform: 'uppercase', opacity: 0.5 }}>NO VOICE PACKETS DETECTED</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCalls.map(call => {
                  const callTime = call.timestamp || (call.id > 100000 ? call.id : Date.now());
                  const dateStr = new Date(callTime).toLocaleString();
                  const cleanPhone = (p) => {
                    if (!p) return '';
                    const d = String(p).replace(/\D/g, '');
                    return d.length >= 10 ? d.slice(-10) : String(p);
                  };
                  const displayPhone = cleanPhone(call.phone) || call.phone;
                  const match = contacts.find(c => cleanPhone(c.phone) === cleanPhone(call.phone));
                  const displayName = match ? match.name : 'NA';
                  const isChecked = selectedIds.has(call.id);

                  return (
                    <tr key={call.id} style={isChecked ? { backgroundColor: 'rgba(19, 183, 130, 0.06)' } : undefined}>
                      <td style={{ width: '44px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(call.id)}
                          className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600' }}>
                          {call.type === 'INCOMING' ? <PhoneIncoming size={14} color="#13b782" /> : <PhoneOutgoing size={14} color="#3b82f6" />}
                          {displayName}
                        </div>
                      </td>
                      <td 
                        style={{ fontFamily: 'monospace', color: '#60a5fa', cursor: 'pointer' }}
                        onClick={() => sipService.dial(displayPhone)}
                        title={`Click to dial ${displayPhone}`}
                      >
                        {displayPhone}
                      </td>
                      <td>
                        <span style={{ padding: '4px 8px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                          {call.description || 'PACKET CAPTURED'}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{call.duration || '00:00'}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button 
                            className={`btn ${playingId === call.id ? 'btn-primary' : 'btn-secondary'}`} 
                            style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', borderRadius: '20px', whiteSpace: 'nowrap' }}
                            onClick={() => handlePlay(call)}
                          >
                            {playingId === call.id ? <Pause size={14} /> : <Play size={14} />}
                            {playingId === call.id ? `${formatAudioTime(scaledProgress)} / ${call.duration}` : 'PLAY RAW'}
                          </button>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} 
                            title="Download WAV Audio"
                            onClick={() => handleDownload(call)}
                          >
                            <Download size={14} />
                          </button>
                        </div>
                      </td>
                      <td style={{ opacity: 0.7, fontSize: '11px' }}>{call.agent || call.location || 'SECURE LOCAL NODE'}</td>
                      <td style={{ fontSize: '11px', opacity: 0.7 }}>{dateStr}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION FOOTER */}
        <Pagination 
          totalRecords={visibleCalls.length}
          recordsPerPage={recordsPerPage}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onRecordsPerPageChange={setRecordsPerPage}
        />
      </div>
    </div>
  );
};

export default VoiceBox;
