import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, LogIn, Eye, EyeOff } from 'lucide-react';
import systemLogger from '../utils/logger';

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState(() => {
    return sessionStorage.getItem('sessionExpired') || null;
  });
  const navigate = useNavigate();

  const [crmSettings, setCrmSettings] = useState(() => {
    const cached = localStorage.getItem('crmSettings');
    return cached ? JSON.parse(cached) : { companyName: 'DEMO', logoText: 'A' };
  });

  React.useEffect(() => {
    fetch('/api/crm-settings')
      .then(res => res.ok ? res.json() : null)
      .then(settings => {
        if (settings && settings.companyName) {
          setCrmSettings(settings);
          localStorage.setItem('crmSettings', JSON.stringify(settings));
        }
      })
      .catch(console.error);

    const handleSettingsUpdate = (e) => {
      if (e.detail) setCrmSettings(e.detail);
    };
    window.addEventListener('crmSettingsUpdated', handleSettingsUpdate);
    return () => window.removeEventListener('crmSettingsUpdated', handleSettingsUpdate);
  }, []);

  const handleLogin = (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    setTimeout(() => {
      fetch('/api/users')
        .then(res => res.json())
        .then(async users => {
          const searchUsername = username.trim();
          const searchPassword = password.trim();

          const foundUser = users.find(u => 
            (u.number?.trim() === searchUsername || u.username?.trim() === searchUsername) && 
            u.password === searchPassword
          );
          
          if (foundUser) {
            sessionStorage.removeItem('sessionExpired');
            try { await systemLogger.log('LOGIN', foundUser.username, `User logged in from login page`); } catch(e) {}
            onLogin(foundUser);
            navigate('/');
          } else if (username === 'admin' && password === 'admin') {
            sessionStorage.removeItem('sessionExpired');
            try { await systemLogger.log('LOGIN', 'Admin', `System Administrator logged in`); } catch(e) {}
            onLogin({ username: 'Admin', status: 'Admin', extension: '3002' });
            navigate('/');
          } else {
            alert(`Login Failed: The username or password you entered is incorrect.\n\nMake sure you are typing the exact Username and Password you set when creating the account (they are case sensitive).`);
            setIsLoading(false);
          }
        })
        .catch(err => {
          console.error('Failed to fetch users:', err);
          alert('Error connecting to database. Make sure the backend server is running.');
          setIsLoading(false);
        });
    }, 1200);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#151923] [data-theme=light]:bg-[#f1f5f9] p-6 selection:bg-[#13b782]/30 selection:text-white transition-colors duration-200">
      <div className="w-full max-w-[420px] p-8 sm:p-12 bg-[#1e2532] [data-theme=light]:bg-white rounded-2xl border border-[#2a3447] [data-theme=light]:border-slate-200 shadow-2xl shadow-black/60 [data-theme=light]:shadow-slate-300/60 transition-all">
        {/* Brand Header: Centered Glowing Green 'A' Box + DEMO Title */}
        <div className="text-center mb-8">
          <div 
            className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-[#151923] [data-theme=light]:bg-emerald-50 border-2 border-[#13b782] shadow-[0_0_20px_rgba(19,183,130,0.5)] select-none overflow-hidden transition-all duration-300"
          >
            {crmSettings.logoImage && crmSettings.logoImage !== '/hero.png?v=2' && crmSettings.logoImage !== '/hero.png?v=3' ? (
              <img src={crmSettings.logoImage} alt="Logo" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
            ) : (
              <span className="text-3xl font-black text-[#13b782] drop-shadow-[0_0_10px_rgba(19,183,130,0.6)]">
                {crmSettings.logoText || 'A'}
              </span>
            )}
          </div>

          <div className="flex flex-col mb-4">
            <h1 className="text-4xl font-black text-[#13b782] tracking-wider leading-none m-0 text-center drop-shadow-[0_0_15px_rgba(19,183,130,0.3)]">
              {crmSettings.companyName || 'DEMO'}
            </h1>
            <div className="w-12 h-1.5 bg-[#13b782] rounded-full mx-auto my-3 shadow-[0_0_8px_rgba(19,183,130,0.5)]" />
            <span className="text-[11px] font-extrabold text-slate-400 [data-theme=light]:text-slate-500 tracking-widest uppercase text-center block">
              SECURE ENTERPRISE GATEWAY
            </span>
          </div>
        </div>
        
        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-400 [data-theme=light]:text-slate-600 uppercase tracking-wider">USERNAME</label>
            <div className="relative flex items-center">
              <input 
                type="text" 
                required 
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (sessionExpiredMsg) {
                    sessionStorage.removeItem('sessionExpired');
                    setSessionExpiredMsg(null);
                  }
                }}
                placeholder="Enter Username" 
                className="w-full bg-[#151923] [data-theme=light]:bg-[#f8fafc] border border-[#2a3447] [data-theme=light]:border-[#cbd5e1] rounded-xl px-4 py-3.5 pr-10 text-sm text-white [data-theme=light]:text-[#0f172a] placeholder-slate-500 [data-theme=light]:placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-2 focus:ring-[#13b782]/25 transition-all login-input"
              />
              <User size={18} className="absolute right-4 text-slate-400 [data-theme=light]:text-slate-500 pointer-events-none" />
            </div>
          </div>
          
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-400 [data-theme=light]:text-slate-600 uppercase tracking-wider">PASSWORD</label>
            <div className="relative flex items-center">
              <input 
                type={showPassword ? "text" : "password"} 
                required 
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (sessionExpiredMsg) {
                    sessionStorage.removeItem('sessionExpired');
                    setSessionExpiredMsg(null);
                  }
                }}
                placeholder="Enter Password" 
                className="w-full bg-[#151923] [data-theme=light]:bg-[#f8fafc] border border-[#2a3447] [data-theme=light]:border-[#cbd5e1] rounded-xl px-4 py-3.5 pr-12 text-sm text-white [data-theme=light]:text-[#0f172a] placeholder-slate-500 [data-theme=light]:placeholder-slate-400 focus:outline-none focus:border-[#13b782] focus:ring-2 focus:ring-[#13b782]/25 transition-all login-input"
              />
              <button 
                type="button"
                className="absolute right-4 text-slate-400 hover:text-white [data-theme=light]:text-slate-500 [data-theme=light]:hover:text-slate-800 transition-colors cursor-pointer"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          
          <div className="pt-2">
            <button 
              type="submit" 
              className="w-full !bg-[#13b782] hover:!bg-[#0ea374] text-white font-black py-3.5 px-6 rounded-xl tracking-wider text-sm transition-all duration-200 flex items-center justify-center shadow-lg shadow-[#13b782]/35 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer uppercase" 
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              ) : (
                "LOG IN"
              )}
            </button>
          </div>
        </form>

        {/* Show Session Expired Notice ONLY if session actually expired */}
        {sessionExpiredMsg && (
          <div className="mt-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 [data-theme=light]:text-amber-700 text-xs font-semibold text-center tracking-wide flex items-center justify-center gap-2">
            <span>⚠️</span>
            <span>{sessionExpiredMsg}</span>
            <button 
              type="button" 
              onClick={() => {
                sessionStorage.removeItem('sessionExpired');
                setSessionExpiredMsg(null);
              }}
              className="ml-auto text-amber-500/70 hover:text-amber-600 text-sm font-bold cursor-pointer"
              title="Dismiss"
            >
              ×
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
