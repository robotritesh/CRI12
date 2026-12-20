import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, User } from 'lucide-react';

const IncomingCallModal = ({ invitation, onAccept, onReject }) => {
  const [callerName, setCallerName] = useState('Unknown Caller');
  const [callerDetails, setCallerDetails] = useState('');

  const remoteIdentity = invitation?.remoteIdentity;
  const callerNumber = remoteIdentity ? remoteIdentity.uri.user : 'Unknown';

  useEffect(() => {
    if (callerNumber && callerNumber !== 'Unknown') {
      fetch('/api/contacts')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            const match = data.find(c => c.phone && (c.phone.replace(/\D/g, '').includes(callerNumber.replace(/\D/g, '')) || callerNumber.replace(/\D/g, '').includes(c.phone.replace(/\D/g, ''))));
            if (match) {
              setCallerName(match.name || 'Unknown Caller');
              if (match.location || match.email) {
                setCallerDetails([match.location, match.email].filter(Boolean).join(' • '));
              }
            }
          }
        })
        .catch(err => console.error("Error fetching caller details:", err));
    }
  }, [callerNumber]);

  if (!invitation) return null;

  return (
    <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999]">
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-12 text-center shadow-2xl max-w-md w-full animate-in fade-in zoom-in-95 duration-200">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto mb-6 text-white shadow-lg shadow-indigo-500/40 animate-pulse">
          <User size={48} />
        </div>
        <p className="text-sm font-bold text-[var(--text-secondary)] mb-2 tracking-widest uppercase">Incoming Call</p>
        
        <h2 className={`text-4xl font-extrabold text-[var(--text-primary)] ${callerName !== 'Unknown Caller' ? 'mb-2' : 'mb-10'}`}>
          {callerName !== 'Unknown Caller' ? callerName : callerNumber}
        </h2>
        
        {callerName !== 'Unknown Caller' && (
          <div className="text-[var(--text-secondary)] mb-10 text-base">
            <div className="font-semibold mb-2 text-blue-400 font-mono text-xl">{callerNumber}</div>
            {callerDetails && <div>{callerDetails}</div>}
          </div>
        )}
        
        <div className="flex items-center justify-center gap-8">
          <button 
            className="flex flex-col items-center gap-2 group cursor-pointer" 
            onClick={() => onReject(invitation)}
          >
            <div className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 flex items-center justify-center text-white shadow-lg shadow-rose-500/40 transition-all duration-200 group-hover:scale-110">
              <PhoneOff size={28} />
            </div>
            <span className="text-xs font-bold text-rose-400 tracking-wider">REJECT</span>
          </button>
          
          <button 
            className="flex flex-col items-center gap-2 group cursor-pointer" 
            onClick={() => onAccept(invitation)}
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/40 transition-all duration-200 group-hover:scale-110 animate-bounce">
              <Phone size={28} />
            </div>
            <span className="text-xs font-bold text-emerald-400 tracking-wider">ACCEPT</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallModal;
