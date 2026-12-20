import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, PhoneOff, Mic, MicOff, Volume2, Radio, Loader2, X, Delete, PhoneIncoming, PhoneMissed, PhoneOutgoing, Menu, Minus, Maximize2, Minimize2, ChevronDown, ChevronUp } from 'lucide-react';

import sipService from '../services/sipService';
import systemLogger from '../utils/logger';

const incomingCallAudio = '/incoming_call.mp3';

let audioCtx = null;
let ringbackInterval = null;

const playOutgoingRingbackCycle = () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(e => console.warn(e));
  const playRingSegment = (startTime, duration) => {
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc1.type = 'sine'; osc1.frequency.value = 400;
    osc2.type = 'sine'; osc2.frequency.value = 450;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
    gain.gain.setValueAtTime(0.3, startTime + duration - 0.05);
    gain.gain.linearRampToValueAtTime(0, startTime + duration);
    osc1.connect(gain); osc2.connect(gain); gain.connect(audioCtx.destination);
    osc1.start(startTime); osc2.start(startTime);
    osc1.stop(startTime + duration + 0.1); osc2.stop(startTime + duration + 0.1);
  };
  const now = audioCtx.currentTime;
  playRingSegment(now, 0.4);
  playRingSegment(now + 0.6, 0.4);
};

const playBusyTone = () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine'; osc.frequency.value = 400;
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  for (let i = 0; i < 6; i++) {
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime + i * 0.5);
    gain.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.5 + 0.25);
  }
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(audioCtx.currentTime); osc.stop(audioCtx.currentTime + 3.0);
};

const startLocalRingback = () => { return; };
const stopLocalRingback = () => { if (ringbackInterval) { clearInterval(ringbackInterval); ringbackInterval = null; } };

let incomingAudioElement = null;
const startIncomingRing = () => {
  if (!incomingAudioElement) { incomingAudioElement = new Audio(incomingCallAudio); incomingAudioElement.loop = true; }
  incomingAudioElement.currentTime = 0; incomingAudioElement.volume = 1.0;
  incomingAudioElement.play().catch(err => console.error("Auto-play blocked", err));
};
const stopIncomingRing = () => { if (incomingAudioElement) { incomingAudioElement.pause(); incomingAudioElement.currentTime = 0; } };

const unlockAudio = () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(e => console.warn(e));
  if (!incomingAudioElement) { incomingAudioElement = new Audio(incomingCallAudio); incomingAudioElement.loop = true; incomingAudioElement.load(); }
  document.removeEventListener('click', unlockAudio);
  document.removeEventListener('keydown', unlockAudio);
};
document.addEventListener('click', unlockAudio);
document.addEventListener('keydown', unlockAudio);

const numpadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

const KeypadIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
    <circle cx="5" cy="6" r="2.2" />
    <circle cx="12" cy="6" r="2.2" />
    <circle cx="19" cy="6" r="2.2" />
    <circle cx="5" cy="12" r="2.2" />
    <circle cx="12" cy="12" r="2.2" />
    <circle cx="19" cy="12" r="2.2" />
    <circle cx="12" cy="18" r="2.2" />
  </svg>
);

const groupLogsByDate = (logs) => {
  const groups = {};
  const todayStr = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  logs.forEach(call => {
    if (!call || !call.timestamp) return;
    const callDate = new Date(call.timestamp);
    const dateStr = callDate.toDateString();
    let headerLabel = '';
    if (dateStr === todayStr) {
      headerLabel = 'TODAY';
    } else if (dateStr === yesterdayStr) {
      headerLabel = 'YESTERDAY';
    } else {
      headerLabel = callDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
    }
    if (!groups[headerLabel]) {
      groups[headerLabel] = [];
    }
    groups[headerLabel].push(call);
  });
  return groups;
};

const CallWidget = () => {
  const navigate = useNavigate();
  const [incomingInvitation, setIncomingInvitation] = useState(null);
  const [callState, setCallState] = useState('idle');
  const [remoteUser, setRemoteUser] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState('00:00');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selectedDisposition, setSelectedDisposition] = useState('');
  const [dispositionNotes, setDispositionNotes] = useState('');
  const [callerName, setCallerName] = useState(null);
  const [rejectionReason, setRejectionReason] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCallMinimized, setIsCallMinimized] = useState(false);
  const [dialNumber, setDialNumber] = useState('');
  const [recentCalls, setRecentCalls] = useState([]);
  const [sipStatus, setSipStatus] = useState('Connecting...');
  const [loggedUser, setLoggedUser] = useState(null);
  const [showRecentCalls, setShowRecentCalls] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);

  // Get logged user
  useEffect(() => {
    try {
      const u = JSON.parse(sessionStorage.getItem('loggedUser'));
      setLoggedUser(u);
    } catch(e) {}
  }, []);

  // SIP status check
  useEffect(() => {
    const checkStatus = () => {
      setSipStatus(sipService.registered ? 'Registered' : (sipService.registrationState || 'Connecting...'));
    };
    checkStatus();
    const interval = setInterval(checkStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  // Load recent calls
  useEffect(() => {
    if (!isExpanded) return;
    const fetchLogs = async () => {
      try {
        const rawLogs = await systemLogger.getLogs();
        const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
        const currentUser = userStr ? JSON.parse(userStr) : null;
        
        // Collect all possible identifiers for the active user (case-insensitive)
        const myIdentifiers = currentUser ? [
          currentUser.username,
          currentUser.name,
          currentUser.number,
          currentUser.extension,
          currentUser.id
        ].filter(Boolean).map(id => String(id).toLowerCase()) : [];

        const logs = rawLogs.filter(log => {
          if (!log) return false;
          const act = (log.actionType || '').toUpperCase();
          const det = (log.details || '').toLowerCase();
          const isCallLog = act.startsWith('CALL') || det.includes('call');
          if (!isCallLog) return false;

          // Strictly require logged-in user match
          if (myIdentifiers.length === 0) return false;

          const logUser = String(log.user || '').toLowerCase();
          return myIdentifiers.some(id => id === logUser || logUser.includes(id));
        });

        logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        setRecentCalls(logs.slice(0, 50));
      } catch(e) { console.error("Failed to fetch logs:", e); }
    };
    fetchLogs();
    window.addEventListener('logsUpdated', fetchLogs);
    return () => window.removeEventListener('logsUpdated', fetchLogs);
  }, [isExpanded]);

  useEffect(() => {
    if (remoteUser && remoteUser !== 'Unknown') {
      const cleanRemote = String(remoteUser).replace(/\D/g, '');
      const resolveName = async () => {
        if (cleanRemote.length >= 2 && cleanRemote.length <= 5) {
          try {
            const uRes = await fetch('/api/users');
            const users = await uRes.json();
            if (Array.isArray(users)) {
              const uMatch = users.find(u => String(u.extension || '').trim() === cleanRemote);
              if (uMatch) {
                setCallerName(`${uMatch.name || uMatch.username} (Ext: ${cleanRemote})`);
                return;
              }
            }
          } catch (e) {}
        }
        try {
          const res = await fetch('/api/contacts');
          const data = await res.json();
          if (Array.isArray(data)) {
            const remoteLast10 = cleanRemote.slice(-10);
            const match = data.find(c => { if (!c.phone) return false; return String(c.phone).replace(/\D/g, '').slice(-10) === remoteLast10; });
            if (match) {
              setCallerName(match.name);
            } else {
              const displayRemote = cleanRemote.length >= 10 ? cleanRemote.slice(-10) : remoteUser;
              setCallerName(!incomingInvitation ? (cleanRemote.length <= 5 ? `Extension ${cleanRemote}` : 'Manual Dial') : displayRemote);
            }
          }
        } catch (e) {
          setCallerName(remoteUser);
        }
      };
      resolveName();
    } else { setCallerName(null); }
  }, [remoteUser, incomingInvitation]);

  const DISPOSITIONS = ["INTERESTED","FREE TRIAL","ACCOUNT OPEN","VOICE MAIL","FOLLOW UP","CALL BACK","NPC","SWITCH OFF","BUSY TONE","NOT REACHABLE","NOT INTERESTED","DND","CALL CUT"];

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const widgetRef = useRef(null);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const offsetRef = useRef({ x: 0, y: 0 });

  const clampOffset = (x, y) => {
    const el = widgetRef.current;
    if (!el) return { x, y };
    const margin = 12;
    const rect = el.getBoundingClientRect();
    const baseLeft = rect.left - offsetRef.current.x;
    const baseRight = rect.right - offsetRef.current.x;
    const baseTop = rect.top - offsetRef.current.y;
    const baseBottom = rect.bottom - offsetRef.current.y;

    const minX = margin - baseLeft;
    const maxX = window.innerWidth - margin - baseRight;
    const minY = margin - baseTop;
    const maxY = window.innerHeight - margin - baseBottom;

    const clampedX = minX <= maxX ? Math.min(Math.max(x, minX), maxX) : maxX;
    const clampedY = minY <= maxY ? Math.min(Math.max(y, minY), maxY) : maxY;
    return { x: clampedX, y: clampedY };
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging.current) return;
      const rawX = e.clientX - dragStart.current.x;
      const rawY = e.clientY - dragStart.current.y;
      const next = clampOffset(rawX, rawY);
      offsetRef.current = next;
      setOffset(next);
    };
    const handleMouseUp = () => { isDragging.current = false; };
    const handleResize = () => {
      const next = clampOffset(offsetRef.current.x, offsetRef.current.y);
      if (next.x !== offsetRef.current.x || next.y !== offsetRef.current.y) {
        offsetRef.current = next;
        setOffset(next);
      }
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const next = clampOffset(offsetRef.current.x, offsetRef.current.y);
      if (next.x !== offsetRef.current.x || next.y !== offsetRef.current.y) {
        offsetRef.current = next;
        setOffset(next);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [callState, isCallMinimized, isExpanded, showRecentCalls]);

  useEffect(() => {
    sipService.onIncomingCall = async (invitation) => {
      let incomingNumber = invitation.remoteIdentity ? invitation.remoteIdentity.uri.user : 'Unknown';
      const cleanDigits = String(incomingNumber).replace(/\D/g, '');
      if (cleanDigits.length >= 10) {
        incomingNumber = cleanDigits.slice(-10);
      }
      
      // Blacklist Check
      try {
        const blacklistRaw = localStorage.getItem('crm_blacklist');
        if (blacklistRaw) {
          const blacklistNodes = JSON.parse(blacklistRaw);
          const cleanIncoming = incomingNumber.replace(/\D/g, '');
          const isBlocked = blacklistNodes.some(node => {
            if (node.isUnlocked) return false;
            const cleanBlocked = (node.number || '').replace(/\D/g, '');
            return incomingNumber === node.number || (cleanIncoming && cleanIncoming === cleanBlocked);
          });
          
          if (isBlocked) {
            console.log(`[Blacklist] Auto-rejecting blocked number: ${incomingNumber}`);
            systemLogger.log('CALL_REJECTED', 'SYSTEM', `Auto-rejected blocked number: ${incomingNumber}`);
            try { await sipService.rejectCall(invitation); } catch(e) {}
            return;
          }
        }
      } catch(e) {
        console.error("Error processing blacklist check", e);
      }

      setIsExpanded(false);
      setIncomingInvitation(invitation);
      setCallState('ringing');
      startIncomingRing();
      setRemoteUser(incomingNumber);
      invitation.stateChange.addListener((state) => { if (state === 'Terminated') { if (!invitation.__accepted) cleanupCall(); } });
    };

    const handleStateChange = (state) => {
      let currentRemoteUser = sipService.session?.remoteIdentity ? sipService.session.remoteIdentity.uri.user : 'Unknown';
      const cleanRemoteDigits = String(currentRemoteUser).replace(/\D/g, '');
      if (cleanRemoteDigits.length >= 10) {
        currentRemoteUser = cleanRemoteDigits.slice(-10);
      }
      if (state === 'Establishing') {
        setIsExpanded(false); setCallState('calling');
        let dialed = sipService.lastDialedNumber;
        if (dialed) {
          const dDigits = String(dialed).replace(/\D/g, '');
          if (dDigits.length >= 10) dialed = dDigits.slice(-10);
        }
        if (sipService.session) { setRemoteUser(dialed || currentRemoteUser); if (!incomingInvitation) startLocalRingback(); }
      } else if (state === 'Established') {
        stopLocalRingback(); setCallState('connected'); startTimeRef.current = Date.now();
        const currentUser = (() => { try { const u = JSON.parse(sessionStorage.getItem('loggedUser')); return u ? u.username : 'Local User'; } catch(e) { return 'Local User'; } })();
        fetch('/api/users/heartbeat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: currentUser, isOnCall: true }) }).catch(() => {});
        startTimer();
      } else if (state === 'Terminated') {
        clearInterval(timerRef.current);
        stopLocalRingback();
        stopIncomingRing();
        setCallState(prev => {
          if (prev === 'declined') return prev;
          if (prev === 'idle' || prev === 'ringing') return 'idle';
          setRejectionReason('CALL ENDED');
          setTimeout(() => { setCallState('disposition'); }, 2000);
          return 'declined';
        });
        const currentUser = (() => { try { const u = JSON.parse(sessionStorage.getItem('loggedUser')); return u ? u.username : 'Local User'; } catch(e) { return 'Local User'; } })();
        const targetUser = sipService.lastDialedNumber || remoteUser || 'Unknown';
        const dur = startTimeRef.current ? Math.floor((Date.now() - startTimeRef.current) / 1000) : 0;
        const mins = Math.floor(dur / 60).toString().padStart(2, '0');
        const secs = (dur % 60).toString().padStart(2, '0');
        systemLogger.log('CALL_ENDED', currentUser, `Call with ${targetUser} ended. Duration: ${mins}:${secs}`);
        fetch('/api/users/heartbeat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: currentUser, isOnCall: false }) }).catch(() => {});
      }
    };
    sipService.addStateListener(handleStateChange);

    sipService.onCallRinging = () => { startLocalRingback(); };
    sipService.onCallRejected = (code, phrase) => {
      stopLocalRingback(); playBusyTone();
      let reason = `CALL REJECTED (${code})`;
      if (code === 486) reason = "BUSY";
      else if (code === 480 || code === 404 || code === 503 || code === 408) reason = "NOT REACHABLE / SWITCH OFF";
      else if (code === 603) reason = "CALL CUT";
      setRejectionReason(reason); setCallState('declined');
      const currentUser = (() => { try { const u = JSON.parse(sessionStorage.getItem('loggedUser')); return u ? u.username : 'Local User'; } catch(e) { return 'Local User'; } })();
      const targetUser = sipService.lastDialedNumber || remoteUser || 'Unknown';
      systemLogger.log('CALL_FAILED', currentUser, `Call with ${targetUser} failed. Reason: ${reason}`);
      setTimeout(() => { setCallState('disposition'); }, 3000);
    };

    if (sipService.session && sipService.session.state !== 'Terminated' && sipService.session.state !== 'Terminating') {
      let currentRemote = sipService.session.remoteIdentity ? sipService.session.remoteIdentity.uri.user : 'Unknown';
      const digits = String(currentRemote).replace(/\D/g, '');
      if (digits.length >= 10) currentRemote = digits.slice(-10);
      setRemoteUser(currentRemote);
      if (sipService.session.state === 'Established') { setCallState('connected'); startTimer(); }
      else { setCallState('calling'); }
    }

    return () => { sipService.removeStateListener(handleStateChange); cleanupCall(); };
  }, []);

  const startTimer = () => {
    let seconds = 0; clearInterval(timerRef.current);
    timerRef.current = setInterval(() => { seconds++; const mins = Math.floor(seconds/60).toString().padStart(2,'0'); const secs = (seconds%60).toString().padStart(2,'0'); setDuration(`${mins}:${secs}`); }, 1000);
  };

  const cleanupCall = () => {
    clearInterval(timerRef.current); stopLocalRingback(); stopIncomingRing();
    setCallState('idle'); setIncomingInvitation(null); setDuration('00:00'); setIsMuted(false);
    setSelectedDisposition(''); setDispositionNotes(''); setRejectionReason(null); setCallerName(null); setDialNumber('');
    setIsCallMinimized(false);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  const handleAccept = async () => {
    if (incomingInvitation) {
      try {
        stopIncomingRing(); setCallState('calling'); incomingInvitation.__accepted = true;
        await sipService.acceptCall(incomingInvitation);
        setIncomingInvitation(null); setCallState('connected'); startTimer();
      } catch(e) { alert("Call Failed: " + e.message); cleanupCall(); }
    }
  };

  const handleReject = async () => {
    if (incomingInvitation) { const inv = incomingInvitation; cleanupCall(); try { await sipService.rejectCall(inv); } catch(e) {} }
  };

  const handleHangup = async () => {
    clearInterval(timerRef.current); stopLocalRingback(); setCallState('disposition');
    try { await sipService.hangup(); } catch(e) {}
  };

  const handleSubmitDisposition = async () => {
    if (!selectedDisposition) return;
    try {
      await fetch('/api/contacts/disposition', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sipService.lastDialedContactId, number: remoteUser, status: selectedDisposition, notes: dispositionNotes, username: (() => { try { const u = JSON.parse(sessionStorage.getItem('loggedUser')); return u ? u.username : ''; } catch(e) { return ''; } })() }) });
      if (['FOLLOW UP','FREE TRIAL','SALES ORDER'].includes(selectedDisposition)) window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `New ${selectedDisposition} logged from call`, time: Date.now() } }));
      window.dispatchEvent(new Event('contactsUpdated'));
      window.dispatchEvent(new Event('forceContactsRefresh'));
    } catch(err) {}
    cleanupCall();
  };

  const toggleMute = () => { const newMuted = !isMuted; setIsMuted(newMuted); sipService.toggleMute(newMuted); };
  const handleMouseDown = (e) => {
    if (e.target.closest('button, input, textarea, select, a, [role="button"]')) return;
    isDragging.current = true;
    dragStart.current = { x: e.clientX - offsetRef.current.x, y: e.clientY - offsetRef.current.y };
  };

  const handleNumpadClick = (digit) => { setDialNumber(prev => prev.length < 15 ? prev + digit : prev); };
  const handleDialBackspace = () => { setDialNumber(prev => prev.slice(0, -1)); };

  const handleDialCall = async () => {
    if (dialNumber.length < 2) return;
    if (isRegistered) {
      try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); stream.getTracks().forEach(track => track.stop()); }
      catch(micError) { alert(`Microphone access blocked.\nError: [${micError.name}: ${micError.message}]\nPlease allow microphone access.`); return; }
    }
    try { await sipService.dial(dialNumber); setIsExpanded(false); }
    catch(error) { alert(`Call Error: ${error.message}`); }
  };

  useEffect(() => {
    if (!isExpanded || callState !== 'idle') return;
    const handleKeyDown = (e) => {
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;
      const key = e.key;
      if (/^[0-9*#]$/.test(key)) setDialNumber(prev => prev.length < 15 ? prev + key : prev);
      else if (key === 'Backspace') setDialNumber(prev => prev.slice(0, -1));
      else if (key === 'Enter') handleDialCall();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded, callState, dialNumber, sipStatus]);

  // Call type helper
  const getCallIcon = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) {
      return <PhoneMissed size={14} className="text-rose-500" />;
    }
    if (act === 'CALL_INCOMING' || det.includes('incoming')) {
      return <PhoneIncoming size={14} className="text-blue-500" />;
    }
    return <PhoneOutgoing size={14} className="text-emerald-500" />;
  };

  const getCallColor = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) return '#ef4444';
    if (act === 'CALL_INCOMING' || det.includes('incoming')) return '#3b82f6';
    return '#22c55e';
  };

  const getCallLabel = (call) => {
    const act = (call.actionType || '').toUpperCase();
    const det = (call.details || '').toLowerCase();
    if (act === 'CALL_FAILED' || act === 'CALL_MISSED' || act === 'CALL_REJECTED' || det.includes('missed') || det.includes('failed') || det.includes('rejected')) return 'Missed';
    if (act === 'CALL_INCOMING' || det.includes('incoming')) return 'Incoming';
    return 'Outgoing';
  };

  const isIncoming = callState === 'ringing';
  const isOutgoing = callState === 'calling';
  const isConnected = callState === 'connected';
  const isDeclined = callState === 'declined';
  const isDisposition = callState === 'disposition';
  const isIdle = !isIncoming && !isOutgoing && !isConnected && !isDeclined && !isDisposition;

  const isRegistered = sipStatus === 'Registered';
  const extNumber = loggedUser?.extension || '';

  // --- Idle collapsed button ---
  if (isIdle && !isExpanded) {
    return null;
  }

  // --- Idle expanded panel ---
  if (isIdle && isExpanded) {
    return (
      <div ref={widgetRef} className="fixed bottom-8 right-8 z-[10000]" style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}>
        <div
          className="w-[320px] max-h-[calc(100vh-2rem)] bg-[var(--bg-secondary)] rounded-3xl shadow-2xl border border-[var(--border-color)] overflow-hidden flex flex-col font-sans text-[var(--text-primary)]"
          onMouseDown={handleMouseDown}
        >
          {/* Header with EXT + Status */}
          <div className="flex justify-between items-center px-5 py-4 bg-[var(--bg-primary)] border-b border-[var(--border-color)] shrink-0 cursor-grab active:cursor-grabbing select-none">
            <div className="flex items-center gap-2">
              {/* Green/Red dot */}
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isRegistered ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-rose-500 shadow-[0_0_8px_#ef4444]'}`} />
              {extNumber && (
                <span className="text-xs font-bold text-violet-400 tracking-wider">EXT: {extNumber}</span>
              )}
              <span className={`text-[11px] font-semibold ${isRegistered ? 'text-emerald-500' : 'text-rose-500'}`}>
                {isRegistered ? 'REGISTERED' : sipStatus.toUpperCase()}
              </span>
              <button 
                onClick={() => {
                  setShowRecentCalls(prev => {
                    const next = !prev;
                    if (next) setShowKeypad(false);
                    return next;
                  });
                }}
                className={`p-1.5 rounded-lg border border-[var(--border-color)] transition-colors cursor-pointer ${showRecentCalls ? 'text-violet-400 border-violet-500/50 bg-violet-500/10' : 'text-slate-400 hover:text-white bg-[var(--bg-secondary)]'}`}
                title="Recent Calls"
              >
                <Menu size={14} />
              </button>
              <button 
                onClick={() => {
                  setShowKeypad(prev => {
                    const next = !prev;
                    if (next) setShowRecentCalls(false);
                    return next;
                  });
                }}
                className={`p-1.5 rounded-lg border border-[var(--border-color)] transition-colors cursor-pointer ${showKeypad ? 'text-emerald-400 border-emerald-500/50 bg-emerald-500/10' : 'text-slate-400 hover:text-white bg-[var(--bg-secondary)]'}`}
                title="Number Keypad"
              >
                <KeypadIcon size={14} />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer" onClick={() => setIsExpanded(false)} title="Minimize (Collapse)">
                <Minus size={16} />
              </button>
              <button className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer" onClick={() => setIsExpanded(false)} title="Close">
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Number display */}
          <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-primary)]/50">
            <span className="text-xl font-bold tracking-wider text-[var(--text-primary)] font-mono truncate">
              {dialNumber || <span className="opacity-40">Enter Number</span>}
            </span>
            <button className="text-slate-400 hover:text-rose-400 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer" onClick={handleDialBackspace} disabled={!dialNumber.length}>
              <Delete size={18} />
            </button>
          </div>

          {/* Numpad */}
          {showKeypad && (
            <div className="grid grid-cols-3 gap-2 p-4">
              {numpadDigits.map(digit => (
                <button 
                  key={digit} 
                  className="h-11 rounded-xl bg-[var(--bg-primary)] hover:bg-[#13b782]/20 hover:text-[#13b782] border border-[var(--border-color)] text-lg font-bold text-[var(--text-primary)] transition-all active:scale-95 flex items-center justify-center cursor-pointer" 
                  onClick={() => handleNumpadClick(digit)}
                >
                  {digit}
                </button>
              ))}
            </div>
          )}

          {/* Call button */}
          <div className="p-4 pt-1">
            <button 
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer" 
              onClick={handleDialCall} 
              disabled={dialNumber.length < 2}
            >
              <Phone size={20} /> Call
            </button>
          </div>

          {/* Recent calls */}
          {showRecentCalls && (
            <div className="max-h-72 overflow-y-auto p-3 space-y-2 border-t border-[var(--border-color)]">
              {recentCalls.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 font-medium">No recent calls</div>
              ) : (
                Object.entries(groupLogsByDate(recentCalls)).map(([dateLabel, calls]) => (
                  <div key={dateLabel} className="mb-3">
                    <div className="text-[11px] font-extrabold text-violet-400 tracking-wider pb-1 border-b border-white/5 mb-2">
                      {dateLabel}
                    </div>
                    {calls.map((call, idx) => {
                      const whoMatch = call.details.match(/Call with\s+(.*?)\s+(ended|failed)/i);
                      const numberDisplay = whoMatch && whoMatch[1] ? whoMatch[1] : 'Unknown';
                      const durationMatch = call.details.match(/Duration:\s*([\d:]+)/);
                      const dur = durationMatch ? durationMatch[1] : '';
                      return (
                        <div 
                          key={idx} 
                          className="flex items-center gap-2 p-2 rounded-xl bg-[var(--bg-primary)] hover:bg-slate-500/10 cursor-pointer transition-colors mb-1.5 border border-transparent hover:border-[var(--border-color)]"
                          onClick={() => setDialNumber(numberDisplay.replace(/\D/g,'').slice(0,15))}
                        >
                          <span 
                            className="flex items-center justify-center w-7 h-7 rounded-full shrink-0"
                            style={{ backgroundColor: `${getCallColor(call)}22` }}
                          >
                            {getCallIcon(call)}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-[var(--text-primary)] tracking-wider truncate">{numberDisplay}</div>
                            <div className="text-[10px] font-semibold" style={{ color: getCallColor(call) }}>
                              {getCallLabel(call)}{dur ? ` • ${dur}` : ''}
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-500 shrink-0">
                            {new Date(call.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- Active call widget minimized ---
  if (isCallMinimized) {
    const statusText = isDisposition ? 'DISPOSITION REQUIRED' :
      isIncoming ? 'INCOMING CALL...' :
      isConnected ? `CONNECTED (${duration})` :
      isOutgoing ? 'CALLING...' :
      (rejectionReason || 'CALL ENDED');
    
    const targetDisplay = callerName || remoteUser || 'Call';

    return (
      <div 
        ref={widgetRef}
        className="fixed bottom-8 right-8 z-[10000] select-none"
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <div 
          className="flex items-center gap-3 px-3.5 py-2.5 bg-[var(--bg-secondary)] border border-emerald-500/50 rounded-2xl shadow-2xl backdrop-blur-md cursor-grab active:cursor-grabbing text-[var(--text-primary)] hover:border-emerald-400 transition-all"
          onMouseDown={handleMouseDown}
          onDoubleClick={() => setIsCallMinimized(false)}
          title="Drag with cursor • Click expand to restore"
        >
          {/* Status Indicator */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`w-2.5 h-2.5 rounded-full inline-block ${
              isConnected ? 'bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse' :
              isIncoming ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b] animate-bounce' :
              isDisposition ? 'bg-violet-400 shadow-[0_0_8px_#a78bfa]' :
              'bg-blue-400 shadow-[0_0_8px_#60a5fa]'
            }`} />
            {extNumber && (
              <span className="text-[10px] font-mono font-bold text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded border border-violet-500/20">
                EXT: {extNumber}
              </span>
            )}
          </div>

          {/* Caller / Status info */}
          <div 
            className="flex flex-col cursor-pointer max-w-[150px] min-w-[90px]"
            onClick={() => setIsCallMinimized(false)}
            title="Click to restore full call window"
          >
            <span className="text-xs font-black truncate text-[var(--text-primary)]">
              {targetDisplay}
            </span>
            <span className={`text-[9px] font-bold tracking-wider truncate ${
              isDisposition ? 'text-amber-400' :
              isConnected ? 'text-emerald-400' :
              'text-slate-400'
            }`}>
              {statusText}
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0 ml-1">
            <button 
              className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 transition-colors cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setIsCallMinimized(false); }}
              title="Expand using cursor"
            >
              <Maximize2 size={13} />
            </button>
            <button 
              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              onClick={(e) => { e.stopPropagation(); cleanupCall(); }}
              title="Close"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Active call widget ---
  return (
    <div ref={widgetRef} className="fixed bottom-8 right-8 z-[10000]" style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}>
      <div
        className="w-[320px] max-h-[calc(100vh-2rem)] bg-[var(--bg-secondary)] rounded-3xl shadow-2xl border border-[var(--border-color)] flex flex-col overflow-hidden text-[var(--text-primary)] font-sans"
        onMouseDown={handleMouseDown}
      >
        <div 
          className="flex justify-between items-center px-5 py-3.5 bg-[var(--bg-primary)] border-b border-[var(--border-color)] cursor-grab active:cursor-grabbing select-none shrink-0" 
          onMouseDown={handleMouseDown}
          onDoubleClick={() => setIsCallMinimized(true)}
          title="Drag to reposition • Double-click to minimize"
        >
          <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest uppercase">
            <span className={`w-2 h-2 rounded-full inline-block ${isRegistered ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'}`} />
            {extNumber && <span className="bg-violet-500/15 text-violet-400 px-1.5 py-0.5 rounded text-[10px] border border-violet-500/30">EXT: {extNumber}</span>}
            <span className="text-emerald-500 tracking-wider">SECURE ASTERISK UPLINK</span>
          </div>
          <div className="flex items-center gap-1">
            <button 
              className="p-1 text-slate-400 hover:text-[var(--text-primary)] hover:bg-slate-500/10 rounded transition-colors cursor-pointer" 
              onClick={(e) => { e.stopPropagation(); setIsCallMinimized(true); }}
              title="Minimize using cursor"
            >
              <Minus size={16} />
            </button>
            <button 
              className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-500/10 rounded transition-colors cursor-pointer" 
              onClick={cleanupCall}
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto min-h-0 flex-1">
          <div className={`p-6 flex flex-col items-center text-center ${isDisposition ? 'py-3 px-5' : ''}`}>
            {!isDisposition && (
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-5 transition-all ${
                isIncoming ? 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_30px_rgba(16,186,131,0.3)] animate-pulse' :
                isConnected ? 'bg-emerald-500/15 text-emerald-400 border-2 border-emerald-500 shadow-[0_0_20px_rgba(16,186,131,0.25)]' :
                isOutgoing ? 'bg-blue-500/15 text-blue-400 animate-pulse' :
                isDeclined ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30' :
                'bg-[#13b782]/10 text-[#13b782]'
              }`}>
                <Phone size={36} />
              </div>
            )}
            <h2 className="text-lg font-black text-[var(--text-primary)] tracking-wide mb-1 text-center truncate max-w-full px-2">
              {isOutgoing ? (callerName || 'CALLING...') : isDeclined ? 'CALL ENDED' : (callerName || remoteUser)}
            </h2>
            <div className="px-3 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono font-bold text-[var(--text-secondary)] mb-2">
              {remoteUser}
            </div>
            <div className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-wider uppercase text-slate-400">
              {isIncoming && <><Loader2 size={16} className="animate-spin text-emerald-400" /> INCOMING CALL...</>}
              {isOutgoing && <><Loader2 size={16} className="animate-spin text-blue-400" /> CONNECTING...</>}
              {isConnected && <><span className="text-[#13b782] animate-pulse">●</span> {duration}</>}
              {isDeclined && <><PhoneOff size={16} className="text-rose-500" /> {rejectionReason || 'CALL DECLINED'}</>}
              {isDisposition && <><PhoneOff size={16} className="text-slate-400" /> CALL ENDED</>}
            </div>
          </div>

          {isDisposition ? (
            <div className="p-3.5 border-t border-[var(--border-color)] bg-[var(--bg-primary)]/40 flex flex-col gap-2.5">
              <div className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">CALL DISPOSITION STATUS</div>
              <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {DISPOSITIONS.map(disp => (
                  <button 
                    key={disp} 
                    className={`py-1.5 px-2 text-[11px] font-bold rounded-xl border transition-all text-center truncate cursor-pointer ${
                      selectedDisposition === disp ? 
                      'border-emerald-500 bg-emerald-500/20 text-emerald-400 font-extrabold shadow-sm' : 
                      'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-emerald-500/50 hover:text-emerald-500'
                    }`} 
                    onClick={() => setSelectedDisposition(disp)}
                  >
                    {disp}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-extrabold tracking-wider text-[var(--text-secondary)] uppercase mt-0.5">CALL SUMMARY</div>
              <textarea 
                className="w-full h-14 p-2.5 text-xs bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-emerald-500 resize-none font-sans" 
                placeholder="Input notes for secure commit..." 
                value={dispositionNotes} 
                onChange={e => setDispositionNotes(e.target.value)} 
              />
              <button 
                className={`w-full py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all ${
                  selectedDisposition ? 
                  'bg-emerald-500 hover:bg-emerald-600 cursor-pointer shadow-lg shadow-emerald-500/25' : 
                  'bg-slate-700/50 cursor-not-allowed opacity-50'
                }`} 
                onClick={handleSubmitDisposition} 
                disabled={!selectedDisposition}
              >
                {selectedDisposition ? 'SUBMIT' : 'SELECT STATUS FIRST THEN SUBMIT'}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-4 p-4 border-t border-[var(--border-color)] bg-[var(--bg-primary)]/30">
              {isDeclined ? null : isIncoming ? (
                <>
                  <button className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/30 transition-transform hover:scale-105 active:scale-95 cursor-pointer" onClick={handleReject}>
                    <PhoneOff size={24} />
                  </button>
                  <button className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/30 transition-transform hover:scale-105 active:scale-95 animate-bounce cursor-pointer" onClick={handleAccept}>
                    <Phone size={24} />
                  </button>
                </>
              ) : (
                <>
                  <button 
                    className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                      isMuted ? 'border-amber-500 bg-amber-500/20 text-amber-400' : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`} 
                    onClick={toggleMute}
                  >
                    {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
                  </button>
                  <button className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/30 transition-transform hover:scale-105 active:scale-95 cursor-pointer" onClick={handleHangup}>
                    <PhoneOff size={24} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CallWidget;
