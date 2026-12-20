import React, { useState, useEffect, useRef } from 'react';
import { Save, Layers, Lock, KeyRound, ShieldAlert, Check, X, ShieldCheck, Image as ImageIcon, Upload, RefreshCw, Eye, Sparkles, Monitor, AppWindow, HelpCircle } from 'lucide-react';

const SettingsCRM = () => {
  const [companyName, setCompanyName] = useState('DEMO');
  const [logoText, setLogoText] = useState('A');
  const [subtitle, setSubtitle] = useState('COMMAND CENTER');
  const [userSubtitle, setUserSubtitle] = useState('NETWORK ASSOCIATE');
  const [logoImage, setLogoImage] = useState('/hero.png?v=3');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Security code state (default: 0926)
  const [securityCode, setSecurityCode] = useState(() => {
    return localStorage.getItem('crmSecurityCode') || '0926';
  });

  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState('');

  // Code change state
  const [showCodeChange, setShowCodeChange] = useState(false);
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [changeStatus, setChangeStatus] = useState({ msg: '', isError: false });

  useEffect(() => {
    if (!localStorage.getItem('crmSecurityCode')) {
      localStorage.setItem('crmSecurityCode', '0926');
    }

    const cached = localStorage.getItem('crmSettings');
    if (cached) {
      try {
        const settings = JSON.parse(cached);
        if (settings.companyName) setCompanyName(settings.companyName);
        if (settings.logoText) setLogoText(settings.logoText);
        if (settings.subtitle) setSubtitle(settings.subtitle);
        if (settings.userSubtitle) setUserSubtitle(settings.userSubtitle);
        if (settings.logoImage) setLogoImage(settings.logoImage);
      } catch (e) {
        console.error('Failed to parse crmSettings', e);
      }
    }

    fetch('/api/crm-settings')
      .then(res => res.ok ? res.json() : null)
      .then(settings => {
        if (settings) {
          if (settings.companyName) setCompanyName(settings.companyName);
          if (settings.logoText) setLogoText(settings.logoText);
          if (settings.subtitle) setSubtitle(settings.subtitle);
          if (settings.userSubtitle) setUserSubtitle(settings.userSubtitle);
          if (settings.logoImage) setLogoImage(settings.logoImage);
          localStorage.setItem('crmSettings', JSON.stringify(settings));
        }
      })
      .catch(() => {});
  }, []);

  const updateDocumentFavicon = (href) => {
    const iconLinks = document.querySelectorAll("link[rel*='icon'], link[rel='apple-touch-icon']");
    iconLinks.forEach(link => {
      link.removeAttribute('type');
      link.href = href;
    });
  };

  const handleImageFileChange = async (e) => {
    const inputEl = e.target;
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('favicon', file);
    setIsUploading(true);

    try {
      const res = await fetch('/api/crm-settings/favicon', {
        method: 'POST',
        body: formData
      });
      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch { data = { error: text || `HTTP ${res.status}` }; }

      if (res.ok && data.success && data.url) {
        setLogoImage(data.url);
        updateDocumentFavicon(data.url);
      } else {
        alert('Failed to upload image: ' + (data.error || `Server error (${res.status})`));
      }
    } catch (err) {
      console.error('Error uploading favicon:', err);
      alert('Error uploading image to server');
    } finally {
      inputEl.value = '';
      setIsUploading(false);
    }
  };

  const handleResetImage = () => {
    const defaultHero = '/hero.png?v=3';
    setLogoImage(defaultHero);
    updateDocumentFavicon(defaultHero);
  };

  const handleSaveClick = () => {
    setEnteredCode('');
    setCodeError('');
    setShowVerifyModal(true);
  };

  const handleConfirmSave = (e) => {
    e.preventDefault();
    if (enteredCode !== securityCode) {
      setCodeError('Incorrect Security Code! Only authorized creator can save changes.');
      return;
    }

    const settings = { companyName, logoText, subtitle, userSubtitle, logoImage };
    localStorage.setItem('crmSettings', JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('crmSettingsUpdated', { detail: settings }));

    // Instant update to document title and favicon
    document.title = companyName || 'DEMO';
    const titleEl = document.getElementById('app-title');
    if (titleEl) titleEl.innerText = companyName || 'DEMO';

    updateDocumentFavicon(logoImage);

    // Also save to global backend so other IPs see it
    fetch('/api/crm-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    }).catch(console.error);

    setShowVerifyModal(false);
    alert('✅ Custom CRM Settings saved successfully! All branding and icons updated.');
  };

  const handleChangeCodeSubmit = (e) => {
    e.preventDefault();
    setChangeStatus({ msg: '', isError: false });

    if (oldCode !== securityCode) {
      setChangeStatus({ msg: 'Current security code is incorrect.', isError: true });
      return;
    }
    if (!newCode || newCode.trim().length < 4) {
      setChangeStatus({ msg: 'New security code must be at least 4 digits/characters.', isError: true });
      return;
    }

    const updated = newCode.trim();
    localStorage.setItem('crmSecurityCode', updated);
    setSecurityCode(updated);
    setOldCode('');
    setNewCode('');
    setChangeStatus({ msg: '✅ Security code updated successfully!', isError: false });
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-2">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 bg-[var(--bg-secondary)] p-6 rounded-2xl border border-[var(--border-color)] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-indigo-500/15 text-indigo-400 rounded-2xl flex items-center justify-center shrink-0">
            <Layers size={32} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-[var(--text-primary)]">Custom CRM Branding</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">Configure company name, logo badge, sidebar titles, and browser favicon across all users.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold self-start sm:self-center">
          <ShieldCheck size={16} />
          <span>Creator PIN Protected</span>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: Controls & Form Inputs (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">

          {/* Section 1: Enterprise Brand Identity */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-color)] p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[var(--border-color)]">
              <Sparkles size={18} className="text-indigo-400" />
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">1. Brand Identity</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Company Name</span>
                  <span className="text-[10px] text-indigo-400 lowercase tracking-normal">Sidebar &amp; Browser title</span>
                </label>
                <input
                  type="text"
                  className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm font-semibold text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-colors"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. DEMO"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Displays on the sidebar header and top browser tab.</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Logo Letter</span>
                  <span className="text-[10px] text-indigo-400 lowercase tracking-normal">Badge icon</span>
                </label>
                <input
                  type="text"
                  maxLength={4}
                  className="w-full py-2.5 px-3.5 text-center bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm font-black text-emerald-400 focus:outline-none focus:border-emerald-500 transition-colors uppercase tracking-widest"
                  value={logoText}
                  onChange={(e) => setLogoText(e.target.value)}
                  placeholder="A"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">1-4 letter badge monogram.</span>
              </div>
            </div>
          </div>

          {/* Section 2: Sidebar Navigation Subtitles */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-color)] p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[var(--border-color)]">
              <Monitor size={18} className="text-emerald-400" />
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">2. Sidebar Subtitles by Role</h2>
            </div>
            <p className="text-xs text-slate-400 mb-4">Set the badge subtitle shown directly beneath your company name in the sidebar for different account types.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <span>Admin Subtitle</span>
                </label>
                <input
                  type="text"
                  className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm font-semibold text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-colors"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. COMMAND CENTER"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Shown to system administrators.</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <span>Staff / User Subtitle</span>
                </label>
                <input
                  type="text"
                  className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm font-semibold text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-colors"
                  value={userSubtitle}
                  onChange={(e) => setUserSubtitle(e.target.value)}
                  placeholder="e.g. NETWORK ASSOCIATE"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Shown to sales associates, TLs, and staff.</span>
              </div>
            </div>
          </div>

          {/* Section 3: Browser Favicon & Apple Touch Icon */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-color)] p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[var(--border-color)]">
              <ImageIcon size={18} className="text-teal-400" />
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">3. Browser Favicon &amp; App Icon</h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center p-2 shadow-inner shrink-0">
                  <img
                    src={logoImage}
                    alt="Current Favicon"
                    className="w-full h-full object-contain"
                    onError={(e) => { e.target.src = '/hero.png?v=2'; }}
                  />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wide">Favicon Image</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Supports PNG, SVG, ICO, JPG, WEBP</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".png,.jpg,.jpeg,.webp,.svg,.ico,.gif,image/*"
                  className="hidden"
                  onChange={handleImageFileChange}
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  className="py-2.5 px-4 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload size={14} />
                  <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetImage}
                  className="py-2.5 px-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-[var(--border-color)] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Reset to default icon"
                >
                  <RefreshCw size={12} />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          {/* Section 4: Security PIN Management */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-color)] p-6 shadow-sm">
            <div
              onClick={() => setShowCodeChange(!showCodeChange)}
              className="flex justify-between items-center cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-xs uppercase tracking-wider">
                <Lock size={16} className="text-amber-400" />
                <span>Creator Security PIN</span>
              </div>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                {showCodeChange ? 'Close PIN Settings ▲' : 'Change Security PIN ▼'}
              </span>
            </div>

            {showCodeChange && (
              <form onSubmit={handleChangeCodeSubmit} className="mt-4 border-t border-[var(--border-color)] pt-4 flex flex-col gap-3">
                {changeStatus.msg && (
                  <div className={`p-2.5 rounded-lg text-xs font-semibold ${
                    changeStatus.isError ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {changeStatus.msg}
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Current PIN</label>
                    <input
                      type="password"
                      className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                      value={oldCode}
                      onChange={(e) => setOldCode(e.target.value)}
                      placeholder="Current PIN..."
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">New PIN</label>
                    <input
                      type="password"
                      className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder="New PIN (min 4 digits)..."
                    />
                  </div>
                </div>

                <button type="submit" className="py-2.5 px-4 mt-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors self-start">
                  <KeyRound size={16} />
                  <span>Update Security PIN</span>
                </button>
              </form>
            )}
          </div>

          {/* Action Button: Save & Apply Branding */}
          <button
            className="w-full py-3.5 px-6 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black rounded-2xl text-xs tracking-widest uppercase flex items-center justify-center gap-2.5 transition-all shadow-lg shadow-emerald-500/25 active:scale-[0.99] cursor-pointer"
            onClick={handleSaveClick}
          >
            <Save size={18} />
            <span>Save &amp; Apply Branding Settings</span>
          </button>
        </div>

        {/* RIGHT COLUMN: LIVE REAL-TIME VISUAL PREVIEWS (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6 sticky top-6">

          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-color)] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-black text-sm uppercase tracking-wider">
                <Eye size={18} className="text-emerald-400" />
                <span>Live Interface Preview</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                REAL-TIME
              </span>
            </div>

            {/* Preview 1: Browser Tab Simulation */}
            <div className="mb-6">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                A. Browser Tab Appearance
              </span>
              <div className="p-3 bg-[#0b1329] border border-slate-700/60 rounded-xl shadow-inner">
                {/* Mock Browser Header Bar */}
                <div className="flex items-center gap-1.5 mb-2.5 px-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500/70"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/70"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/70"></div>
                </div>

                {/* Mock Chrome Tab */}
                <div className="flex items-center gap-2.5 px-3 py-2 bg-[#1e293b] rounded-lg border border-slate-600/80 text-xs text-slate-100 shadow-md max-w-sm">
                  <img
                    src={logoImage}
                    alt="Favicon"
                    className="w-4 h-4 rounded-sm object-contain shrink-0"
                    onError={(e) => { e.target.src = '/hero.png?v=2'; }}
                  />
                  <span className="font-bold truncate text-[13px] tracking-wide text-white">{companyName || 'DEMO'}</span>
                  <X size={13} className="ml-auto text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0 cursor-pointer" />
                </div>
              </div>
            </div>

            {/* Preview 2: Admin Sidebar Header Simulation */}
            <div className="mb-6">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                B. Sidebar Header (Admin View)
              </span>
              <div className="p-4 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl shadow-inner">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 min-w-11 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-md shadow-emerald-500/25 select-none overflow-hidden shrink-0">
                    {logoImage && logoImage !== '/hero.png?v=2' && logoImage !== '/hero.png?v=3' ? (
                      <img key={logoImage} src={logoImage} alt="Logo" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                    ) : (
                      <span className="text-white font-black text-2xl leading-none drop-shadow-sm">{logoText || 'A'}</span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h2 className="text-xl font-black text-[var(--text-primary)] m-0 tracking-wider leading-snug truncate">
                      {companyName || 'DEMO'}
                    </h2>
                    <span className="text-[0.62rem] font-bold text-emerald-400 tracking-widest uppercase truncate mt-0.5">
                      {subtitle || 'COMMAND CENTER'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview 3: Staff / User Sidebar Header Simulation */}
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                C. Sidebar Header (Staff / Agent View)
              </span>
              <div className="p-4 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl shadow-inner">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 min-w-11 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-md shadow-emerald-500/25 select-none overflow-hidden shrink-0">
                    {logoImage && logoImage !== '/hero.png?v=2' && logoImage !== '/hero.png?v=3' ? (
                      <img key={logoImage} src={logoImage} alt="Logo" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                    ) : (
                      <span className="text-white font-black text-2xl leading-none drop-shadow-sm">{logoText || 'A'}</span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h2 className="text-xl font-black text-[var(--text-primary)] m-0 tracking-wider leading-snug truncate">
                      {companyName || 'DEMO'}
                    </h2>
                    <span className="text-[0.62rem] font-bold text-teal-400 tracking-widest uppercase truncate mt-0.5">
                      {userSubtitle || 'NETWORK ASSOCIATE'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Explanatory Note */}
            <div className="mt-6 p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs leading-relaxed flex items-start gap-2.5">
              <AppWindow size={16} className="shrink-0 mt-0.5 text-indigo-400" />
              <span>Preview updates in real-time as you type. Once verified with the PIN, all active CRM sessions immediately adopt the new brand identity.</span>
            </div>
          </div>

        </div>

      </div>

      {/* Security Verification Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex items-center gap-2.5 mb-3 text-emerald-500">
              <ShieldAlert size={24} />
              <div className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">Creator Security Verification</div>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Enter the Creator PIN to confirm and broadcast Custom CRM branding changes.
            </p>

            {codeError && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30 mb-4">
                <ShieldAlert size={16} className="shrink-0" />
                <span>{codeError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmSave} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Creator Security Code</label>
                <input
                  type="password"
                  autoFocus
                  className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  value={enteredCode}
                  onChange={(e) => {
                    setEnteredCode(e.target.value);
                    setCodeError('');
                  }}
                  placeholder="Enter PIN..."
                />
              </div>

              <div className="flex gap-2.5 justify-end mt-2">
                <button
                  type="button"
                  className="py-2 px-4 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  onClick={() => setShowVerifyModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl text-xs font-bold uppercase tracking-wider bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check size={16} />
                  <span>Verify &amp; Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsCRM;