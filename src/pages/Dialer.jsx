import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useOutletContext, useNavigate } from 'react-router-dom';
import { Phone, PhoneOff, Mic, MicOff, Delete, ArrowLeft } from 'lucide-react';
import sipService from '../services/sipService';
import systemLogger from '../utils/logger';

const Dialer = () => {
  const navigate = useNavigate();
  const { loggedUser } = useOutletContext();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const initialNumber = searchParams.get('number') || '';
  const autoDial = searchParams.get('autoDial') === 'true';

  const [phoneNumber, setPhoneNumber] = useState(initialNumber);
  const [callState, setCallState] = useState('idle'); // idle, active, calling
  const [statusMessage, setStatusMessage] = useState('Connecting to PBX...');
  const [recentCalls, setRecentCalls] = useState([]);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const rawLogs = await systemLogger.getLogs();
        const logs = rawLogs.filter(log => {
          const isCallLog = log.actionType === 'CALL_ENDED' || log.actionType === 'CALL_FAILED';
          const isMyCall = loggedUser ? log.user === loggedUser.username : true;
          
          const logDate = new Date(log.timestamp);
          const today = new Date();
          const isToday = logDate.getDate() === today.getDate() && 
                          logDate.getMonth() === today.getMonth() && 
                          logDate.getFullYear() === today.getFullYear();
                          
          return isCallLog && isMyCall && isToday;
        });
        setRecentCalls(logs.slice(0, 50));
      } catch (e) {
        console.error("Failed to fetch logs:", e);
      }
    };

    fetchLogs();
    window.addEventListener('logsUpdated', fetchLogs);
    
    if (callState === 'idle') {
      const timer = setTimeout(fetchLogs, 100);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('logsUpdated', fetchLogs);
      };
    }
    
    return () => window.removeEventListener('logsUpdated', fetchLogs);
  }, [callState]);

  useEffect(() => {
    const handleSipStateChange = (state) => {
      if (state === 'Establishing' || state === 'Established') {
        setCallState('active');
      } else if (state === 'Terminated' || state === 'Terminating') {
        setCallState('idle');
      }
    };

    const initSip = async () => {
      try {
        const ext = loggedUser?.extension || import.meta.env.VITE_SIP_USERNAME || '';
        const pass = loggedUser?.sipPassword || import.meta.env.VITE_SIP_PASSWORD || loggedUser?.password || '';
        await sipService.init(ext, pass);
        setStatusMessage('Registered');

        if (sipService.session) {
          const remoteUser = sipService.session.remoteIdentity ? sipService.session.remoteIdentity.uri.user : 'Unknown Caller';
          setPhoneNumber(remoteUser);
          
          if (sipService.session.state !== 'Terminated' && sipService.session.state !== 'Terminating') {
            setCallState('active');
          }
        }
      } catch (error) {
        console.error("SIP Initialization Error:", error);
        setStatusMessage('Registration Failed');
        alert(`Registration Failed!\n\nReason: ${error.message || error.toString()}\n\nPlease check your SIP Password and Asterisk configuration.`);
      }
    };

    initSip();
    sipService.addStateListener(handleSipStateChange);

    // WhatsApp click-to-call listener
    const handleWAAutodial = (e) => {
      const { number } = e.detail || {};
      if (number) {
        setPhoneNumber(number);
        setTimeout(async () => {
          try {
            await sipService.dial(number);
          } catch(err) {
            console.error('Autodial error:', err);
          }
        }, 500);
      }
    };
    window.addEventListener('crm-autodial', handleWAAutodial);

    const handleForceRefresh = () => {
      setPhoneNumber('');
    };
    window.addEventListener('forceContactsRefresh', handleForceRefresh);

    return () => {
      sipService.removeStateListener(handleSipStateChange);
      window.removeEventListener('crm-autodial', handleWAAutodial);
      window.removeEventListener('forceContactsRefresh', handleForceRefresh);
    };
  }, []);

  const handleCallAction = async () => {
    if (callState === 'idle' && phoneNumber.length >= 2) {
      setCallState('calling');
      
      if (statusMessage === 'Registered') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          stream.getTracks().forEach(track => track.stop());
        } catch (micError) {
          console.error("Microphone test failed:", micError);
          alert(
            "🚨 CRITICAL ERROR: Your computer is blocking the Microphone!\n\n" +
            `Exact Error from your computer: [${micError.name}: ${micError.message}]\n\n` +
            "1. Look at the top right of your Chrome/Edge URL bar for a camera/mic icon with an 'X' on it. Click it and select 'Always allow'.\n" +
            "2. Do you have a microphone plugged in? If no mic is detected, it will block it.\n" +
            "3. Go to Windows Settings -> Privacy -> Microphone and turn ON 'Allow apps to access your microphone'."
          );
          setCallState('idle');
          return;
        }
      }

      try {
        await sipService.dial(phoneNumber);
      } catch (error) {
        console.error("Failed to place call:", error);
        alert(`Call Error: ${error.message}`);
        setCallState('idle');
      }
    }
  };

  const [hasAutoDialed, setHasAutoDialed] = useState(false);

  useEffect(() => {
    if (autoDial && !hasAutoDialed && statusMessage === 'Registered' && phoneNumber.length > 0 && callState === 'idle') {
      setHasAutoDialed(true);
      setTimeout(() => {
        handleCallAction();
      }, 500);
    }
  }, [statusMessage, autoDial, hasAutoDialed, phoneNumber, callState]);

  const handleKeyDown = (e) => {
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
      return;
    }

    const key = e.key;
    if (/^[0-9*#+]$/.test(key)) {
      if (callState === 'idle') {
        setPhoneNumber(prev => prev.length < 16 ? prev + key : prev);
      } else if (callState === 'active') {
        sipService.sendDTMF(key);
      }
    } else if (key === 'Backspace' && callState === 'idle') {
      setPhoneNumber(prev => prev.slice(0, -1));
    } else if (key === 'Enter') {
      if (phoneNumber.length >= 2) {
        handleCallAction();
      }
    }
  };

  useEffect(() => {
    const handlePaste = (e) => {
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
        return;
      }
      
      const pastedData = e.clipboardData.getData('text');
      if (pastedData) {
        const cleaned = pastedData.replace(/[^0-9*#+]/g, '');
        if (cleaned && callState === 'idle') {
          setPhoneNumber(prev => {
            const newVal = prev + cleaned;
            return newVal.slice(0, 15);
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [callState, phoneNumber]);

  const handleNumpadClick = (digit) => {
    if (callState === 'idle') {
      setPhoneNumber(prev => prev.length < 15 ? prev + digit : prev);
    } else if (callState === 'active') {
      sipService.sendDTMF(digit);
    }
  };

  const numpadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">DEMO SMART DIALER</h1>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[var(--text-secondary)] uppercase mt-1">
            ADVANCED COMMUNICATION INTERFACE
          </div>
        </div>
        <div className="flex items-center gap-3">
          {loggedUser?.extension && (
            <span className="text-xs font-bold text-emerald-500 tracking-wider">
              EXT: {loggedUser.extension}
            </span>
          )}
          <div className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 border bg-[var(--bg-surface)] ${
            statusMessage === 'Registered' 
              ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400' 
              : 'border-red-500/30 text-red-500 dark:text-red-400'
          }`}>
            <span className={`w-2.5 h-2.5 rounded-full ${
              statusMessage === 'Registered' 
                ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' 
                : 'bg-red-500'
            }`}></span>
            {statusMessage}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-8 items-start">
        {/* Dialer Panel */}
        <div className="p-8 sm:p-10 flex flex-col items-center bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-3xl shadow-sm">
          <div className="w-full bg-[var(--bg-primary)] rounded-2xl p-4 sm:p-5 mb-8 min-h-[80px] flex items-center justify-between border border-[var(--border-color)] shadow-inner relative">
            <div className="flex items-center justify-center flex-1">
              <h2 className="text-2xl sm:text-3xl tracking-[6px] font-extrabold text-[var(--text-primary)] flex items-center m-0 whitespace-nowrap">
                {phoneNumber ? (
                  phoneNumber
                ) : (
                  <span className="text-[var(--text-secondary)] opacity-40 tracking-[2px] font-semibold text-lg whitespace-nowrap">
                    ENTER NUMBER
                  </span>
                )}
                {callState === 'idle' && <span className="inline-block w-0.5 h-7 bg-emerald-500 animate-pulse ml-2"></span>}
              </h2>
            </div>
            
            <button 
              className="p-2 text-[var(--text-secondary)] hover:text-red-500 transition-colors disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
              onClick={() => setPhoneNumber(prev => prev.slice(0, -1))} 
              disabled={callState !== 'idle' || phoneNumber.length === 0}
            >
              <Delete size={22} />
            </button>

            {callState !== 'idle' && (
              <p className="absolute -bottom-6 left-0 w-full text-center text-xs font-bold text-emerald-500 animate-pulse">
                Active Call
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-5 mb-8 w-full max-w-[280px]">
            {numpadDigits.map(digit => (
              <button 
                key={digit} 
                className="w-[76px] h-[76px] rounded-full bg-[var(--bg-primary)] hover:bg-emerald-500/10 active:scale-95 border border-[var(--border-color)] shadow-sm flex items-center justify-center text-2xl font-light text-[var(--text-primary)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed mx-auto"
                onClick={() => handleNumpadClick(digit)}
                disabled={callState === 'calling'}
              >
                <span>{digit}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center w-full max-w-[280px]">
            <button 
              className="w-18 h-18 rounded-full flex items-center justify-center text-white shadow-xl shadow-emerald-500/30 transition-all cursor-pointer active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
              onClick={handleCallAction}
              disabled={callState !== 'idle' || phoneNumber.length < 2}
            >
              <Phone size={28} />
            </button>
          </div>
        </div>

        {/* Call History Panel */}
        <div className="flex flex-col bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-3xl shadow-sm overflow-hidden max-h-[580px]">
          <div className="p-6 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]/50">
            <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider">Recent Calls</h3>
          </div>
          <ul className="flex-1 overflow-y-auto divide-y divide-[var(--border-color)]">
            {recentCalls.length > 0 ? (
              recentCalls.map((call, idx) => {
                const whoMatch = call.details.match(/Call with\s+(.*?)\s+(ended|failed)/i);
                let numberDisplay = 'Unknown';
                if (whoMatch && whoMatch[1]) {
                  numberDisplay = whoMatch[1];
                } else {
                  const fallbackMatch = call.details.match(/\b[\d*#]+\b/);
                  numberDisplay = fallbackMatch ? fallbackMatch[0] : call.details.split('.')[0] || 'Unknown';
                }
                
                const durationMatch = call.details.match(/Duration:\s*(.*)/);
                const durationDisplay = durationMatch ? durationMatch[1] : '';

                return (
                  <li key={idx} className="p-4 hover:bg-slate-500/10 transition-colors cursor-pointer flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-[var(--text-primary)] text-sm tracking-wider font-mono">
                        {numberDisplay}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {new Date(call.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        {call.actionType === 'CALL_FAILED' ? (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                            <span className="text-red-500 dark:text-red-400">Failed</span>
                          </>
                        ) : (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            <span className="text-emerald-600 dark:text-emerald-400">Success</span>
                          </>
                        )}
                      </span>
                      {durationDisplay && (
                        <span className="text-xs text-[var(--text-secondary)] font-medium">
                          {durationDisplay}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })
            ) : (
              <li className="p-10 text-center text-xs text-[var(--text-secondary)]">
                No recent calls
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Dialer;
