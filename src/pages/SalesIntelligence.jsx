import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, Layout, Zap, Link as LinkIcon, CreditCard, TrendingUp, Mail, FileSpreadsheet, ShieldAlert } from 'lucide-react';

const SalesIntelligence = () => {
  const navigate = useNavigate();

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const isAdmin = currentUser && (
    currentUser.username?.toLowerCase() === 'admin' || 
    currentUser.status?.toLowerCase() === 'admin' ||
    currentUser.role?.toLowerCase() === 'admin'
  );

  const systemRoles = (() => {
    try {
      const cached = localStorage.getItem('systemRoles');
      return cached ? JSON.parse(cached) : [];
    } catch (e) {
      return [];
    }
  })();

  const userStatus = (currentUser?.status || currentUser?.role || '').trim().toLowerCase();
  const roleData = systemRoles.find(r => 
    r.id?.toLowerCase() === userStatus || 
    r.title?.toLowerCase() === userStatus
  );
  const userModules = roleData?.modules || [];
  const hasAccess = isAdmin || userModules.some(m => m.trim().toUpperCase() === 'SALES INTELLIGENCE');

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-6">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mb-4 border border-red-500/20">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-xl font-black uppercase tracking-wider text-[var(--text-primary)]">Access Restricted</h2>
        <p className="text-sm font-medium text-slate-400 mt-2 max-w-md">You do not have authorization to access the Sales Intelligence Hub. Please contact your system administrator in Member Access settings.</p>
        <button 
          onClick={() => navigate('/')} 
          className="mt-6 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:bg-emerald-600 transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const modules = [
    {
      id: 'pipeline',
      title: 'Pipeline',
      description: 'Manage and visualize your sales stages and opportunities.',
      icon: <Layout size={32} />,
      route: '/pipeline',
      color: '#3b82f6'
    },
    {
      id: 'automation',
      title: 'Automation',
      description: 'Create workflows and auto-triggers for lead management.',
      icon: <Zap size={32} />,
      route: '/automation',
      color: '#10b981'
    },
    {
      id: 'integrations',
      title: 'Integrations',
      description: 'Connect with third-party apps and webhooks.',
      icon: <LinkIcon size={32} />,
      route: '/integrations',
      color: '#8b5cf6'
    },
    {
      id: 'payments',
      title: 'Payments',
      description: 'Track invoices, transactions, and payment statuses.',
      icon: <CreditCard size={32} />,
      route: '/payments',
      color: '#f59e0b'
    },
    {
      id: 'ai-leads',
      title: 'AI Lead Scoring',
      description: 'Leverage AI models to rank and prioritize high-value leads.',
      icon: <TrendingUp size={32} />,
      route: '/ai-leads',
      color: '#ec4899'
    },
    {
      id: 'gmail-leads',
      title: 'Gmail Leads',
      description: 'Automatically import and sync leads directly from Gmail.',
      icon: <Mail size={32} />,
      route: '/gmail-leads',
      color: '#ef4444'
    },
    {
      id: 'sheets-import',
      title: 'Sheets Import',
      description: 'Bulk import leads seamlessly from Google Sheets or Excel.',
      icon: <FileSpreadsheet size={32} />,
      route: '/sheets-import',
      color: '#14b8a6'
    }
  ];

  return (
    <div className="w-full max-w-7xl mx-auto py-8 px-4 sm:px-6">
      <div className="flex items-center gap-5 mb-10 bg-[var(--bg-secondary)] p-6 rounded-2xl border border-[var(--border-color)] shadow-sm">
        <div className="bg-emerald-500/15 text-emerald-500 p-4 rounded-2xl flex items-center justify-center shrink-0">
          <Brain size={36} />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wider text-[var(--text-primary)]">Sales Intelligence Hub</h1>
          <p className="text-xs sm:text-sm font-medium text-slate-400 mt-1">Access your powerful sales tools, automations, and AI-driven insights.</p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map((mod) => (
          <div 
            key={mod.id} 
            className="group bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-emerald-500/50 rounded-2xl p-6 flex items-start gap-5 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl shadow-sm"
            onClick={() => navigate(mod.route)}
          >
            <div 
              className="p-3.5 rounded-2xl shrink-0 transition-transform duration-200 group-hover:scale-110" 
              style={{ color: mod.color, backgroundColor: `${mod.color}15` }}
            >
              {mod.icon}
            </div>
            <div className="flex flex-col">
              <h2 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-emerald-400 transition-colors">{mod.title}</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{mod.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SalesIntelligence;
