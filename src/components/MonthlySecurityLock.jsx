import React, { useState, useRef, useEffect } from 'react';
import { ShieldAlert, Lock, KeyRound, Calendar, RefreshCw } from 'lucide-react';

const formatMonthLabel = (monthStr) => {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
    return new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const MonthlySecurityLock = ({
  currentMonth,
  loggedUser,
  networkError,
  onRetryStatus,
  onUnlocked
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef(null);

  const [crmSettings] = useState(() => {
    try {
      const cached = localStorage.getItem('crmSettings');
      return cached ? JSON.parse(cached) : { companyName: 'DEMO', logoText: 'A' };
    } catch {
      return { companyName: 'DEMO', logoText: 'A' };
    }
  });

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmed = code.trim();
    if (!trimmed) {
      setError('Please enter the security code to open CRM.');
      if (inputRef.current) inputRef.current.focus();
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/monthly-security/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmed,
          username: loggedUser?.username || 'CRM User'
        })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setCode('');
        onUnlocked(data);
      } else {
        setError(data.error || 'Invalid security code. Access denied.');
        setCode('');
        if (inputRef.current) inputRef.current.focus();
      }
    } catch {
      setError('Unable to connect to CRM server for verification. Please check server status and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#151923] [data-theme=light]:bg-[#f1f5f9] p-6 select-none transition-colors duration-200">
      <div className="w-full max-w-[440px] p-8 sm:p-10 bg-[#1e2532] [data-theme=light]:bg-white rounded-2xl border border-[#2a3447] [data-theme=light]:border-slate-200 shadow-2xl shadow-black/60 [data-theme=light]:shadow-slate-300/60">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-[#151923] [data-theme=light]:bg-emerald-50 border-2 border-[#13b782] shadow-[0_0_20px_rgba(19,183,130,0.45)] overflow-hidden">
            {crmSettings.logoImage && crmSettings.logoImage !== '/hero.png?v=2' && crmSettings.logoImage !== '/hero.png?v=3' ? (
              <img
                src={crmSettings.logoImage}
                alt="Logo"
                className="w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            ) : (
              <span className="text-3xl font-black text-[#13b782]">
                {crmSettings.logoText || 'A'}
              </span>
            )}
          </div>

          <h1 className="text-2xl font-black text-[#13b782] tracking-wider uppercase m-0">
            {crmSettings.companyName || 'DEMO'}
          </h1>

          <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 [data-theme=light]:text-amber-700 text-[11px] font-bold uppercase tracking-wider">
            <Calendar size={12} />
            <span>{formatMonthLabel(currentMonth)} Verification</span>
          </div>
        </div>

        {/* Security Notice */}
        <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3">
          <ShieldAlert size={20} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 [data-theme=light]:text-slate-600 leading-relaxed">
            <div className="font-bold text-rose-400 [data-theme=light]:text-rose-600 uppercase tracking-wide mb-1">
              CRM Access Locked
            </div>
            Monthly security verification is required from the 7th of every month (and subsequent days until verified). Any CRM account user may enter the security code to unlock the CRM.
          </div>
        </div>

        {(error || networkError) && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 [data-theme=light]:text-rose-600 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{error || 'Unable to verify lock status with server. Please check connection.'}</span>
            {networkError && onRetryStatus && (
              <button
                type="button"
                onClick={onRetryStatus}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw size={11} />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-400 [data-theme=light]:text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Lock size={13} className="text-[#13b782]" />
              <span>Security Code</span>
            </label>
            <input
              ref={inputRef}
              type="password"
              name="monthly-security-code"
              autoComplete="new-password"
              spellCheck={false}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError('');
              }}
              onCopy={(e) => e.preventDefault()}
              placeholder="Enter security code"
              className="w-full py-3 px-4 bg-[#151923] [data-theme=light]:bg-slate-50 border border-[#2a3447] [data-theme=light]:border-slate-300 rounded-xl text-sm font-bold tracking-widest text-white [data-theme=light]:text-slate-900 placeholder:text-slate-500 placeholder:tracking-normal placeholder:font-normal focus:outline-none focus:border-[#13b782] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-5 bg-[#13b782] hover:bg-[#10a372] disabled:opacity-60 text-slate-950 font-black rounded-xl text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#13b782]/25 cursor-pointer"
          >
            <KeyRound size={16} />
            <span>{isSubmitting ? 'Verifying...' : 'Unlock CRM'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default MonthlySecurityLock;
