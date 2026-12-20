import React, { useState, useEffect } from 'react';
import { ShieldAlert, Search, ShieldCheck, X, AlertCircle, UserX, Unlock, Trash2, Calendar, Lock } from 'lucide-react';

const Blacklist = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [blockNumber, setBlockNumber] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [nodeToDelete, setNodeToDelete] = useState(null);
  
  const [contacts, setContacts] = useState([]);
  const [blacklistNodes, setBlacklistNodes] = useState([]);

  // Fetch blacklist from MySQL backend API with fallback to localStorage
  const fetchBlacklist = async () => {
    try {
      const res = await fetch('/api/blacklist?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setBlacklistNodes(data);
          localStorage.setItem('crm_blacklist', JSON.stringify(data));
          return;
        }
      }
    } catch (err) {
      console.warn('API blacklist fetch failed, reading localStorage:', err);
    }
    const saved = localStorage.getItem('crm_blacklist');
    if (saved) {
      try { setBlacklistNodes(JSON.parse(saved)); } catch {}
    }
  };

  const fetchContacts = () => {
    fetch('/api/contacts')
      .then(res => res.json())
      .then(data => setContacts(Array.isArray(data) ? data : []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchBlacklist();
    fetchContacts();
  }, []);

  const handleExecuteBlock = async () => {
    if (!blockNumber.trim()) return;
    
    // Check if name exists in CRM
    const contact = contacts.find(c => {
      const cleanPhone = c.phone?.replace(/\D/g, '');
      const cleanBlock = blockNumber.replace(/\D/g, '');
      return c.phone === blockNumber || (cleanPhone && cleanPhone === cleanBlock);
    });
    
    const newNode = {
      id: Date.now().toString(),
      number: blockNumber.trim(),
      name: contact ? contact.name : null,
      reason: blockReason.trim() || 'No reason provided',
      date: new Date().toLocaleDateString('en-GB'),
      isUnlocked: false
    };
    
    const updated = [newNode, ...blacklistNodes];
    setBlacklistNodes(updated);
    localStorage.setItem('crm_blacklist', JSON.stringify(updated));

    try {
      await fetch('/api/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNode)
      });
    } catch (e) {
      console.error('Failed to sync block to MySQL:', e);
    }

    setIsModalOpen(false);
    setBlockNumber('');
    setBlockReason('');
  };

  const removeNode = async () => {
    if (nodeToDelete) {
      const updated = blacklistNodes.filter(node => String(node.id) !== String(nodeToDelete.id));
      setBlacklistNodes(updated);
      localStorage.setItem('crm_blacklist', JSON.stringify(updated));

      try {
        await fetch(`/api/blacklist/${nodeToDelete.id}`, { method: 'DELETE' });
      } catch (e) {
        console.error('Failed to delete block from MySQL:', e);
      }
      setNodeToDelete(null);
    }
  };

  const toggleLock = async (id) => {
    const target = blacklistNodes.find(node => String(node.id) === String(id));
    if (!target) return;
    const toggled = { ...target, isUnlocked: !target.isUnlocked };
    const updated = blacklistNodes.map(node => String(node.id) === String(id) ? toggled : node);
    setBlacklistNodes(updated);
    localStorage.setItem('crm_blacklist', JSON.stringify(updated));

    try {
      await fetch(`/api/blacklist/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toggled)
      });
    } catch (e) {
      console.error('Failed to update block lock status in MySQL:', e);
    }
  };

  let filteredNodes = blacklistNodes.filter(node => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (node.number && node.number.toLowerCase().includes(q)) || (node.name && node.name.toLowerCase().includes(q));
  });

  if (searchTerm) {
    const q = searchTerm.toLowerCase().trim();
    filteredNodes.sort((a, b) => {
      const aName = (a.name || '').toLowerCase();
      const bName = (b.name || '').toLowerCase();
      const aNum = (a.number || '').toLowerCase();
      const bNum = (b.number || '').toLowerCase();
      const aExact = aName === q || aNum === q;
      const bExact = bName === q || bNum === q;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
      
      const aStart = aName.startsWith(q) || aNum.startsWith(q);
      const bStart = bName.startsWith(q) || bNum.startsWith(q);
      if (aStart && !bStart) return -1;
      if (!aStart && bStart) return 1;
      
      return 0;
    });
  }

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-red-500/10 rounded-lg flex items-center justify-center">
              <ShieldAlert size={14} className="text-red-500" />
            </div>
            <span className="text-[10px] font-extrabold tracking-[2px] text-[var(--text-secondary,#94a3b8)] uppercase">
              SECURITY ENFORCEMENT NODE
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--text-primary,#fff)]">
            Blacklist Manager
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <button 
            className="h-10 px-6 rounded-xl font-extrabold text-[11px] tracking-[1.5px] uppercase text-white shadow-lg shadow-red-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-red-500/40 cursor-pointer flex items-center gap-2 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
            onClick={() => setIsModalOpen(true)}
          >
            + BLOCK NUMBER
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative w-full mb-8">
        <div className="relative flex items-center">
          <Search size={18} className="absolute left-4 text-[var(--text-secondary,#64748b)] pointer-events-none" />
          <input 
            type="text" 
            placeholder="Search blocked nodes by number or name..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-12 pl-12 pr-4 bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] rounded-xl text-sm text-[var(--text-primary,#fff)] placeholder-[var(--text-secondary,#64748b)] focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all"
          />
        </div>
      </div>

      {/* Grid or Empty State */}
      {filteredNodes.length === 0 ? (
        <div className="p-16 text-center flex flex-col items-center justify-center bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] rounded-2xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
            <ShieldCheck size={32} className="text-emerald-500" />
          </div>
          <div>
            <h3 className="text-sm font-black tracking-[2px] text-emerald-500 uppercase">
              SECURE ENVIRONMENT
            </h3>
            <p className="text-xs text-[var(--text-secondary,#94a3b8)] font-medium tracking-wider mt-1 uppercase">
              NO MALICIOUS NODES DETECTED IN BLACKLIST
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNodes.map(node => (
            <div 
              key={node.id} 
              className={`relative overflow-hidden p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border transition-all duration-200 flex flex-col justify-between ${
                node.isUnlocked 
                  ? 'border-emerald-500/30 opacity-75' 
                  : 'border-[var(--border-color,rgba(255,255,255,0.08))] hover:border-red-500/40'
              }`}
            >
              {/* Background Watermark Icon */}
              <ShieldAlert 
                size={160} 
                className={`absolute -right-8 -bottom-8 pointer-events-none opacity-5 ${
                  node.isUnlocked ? 'text-emerald-500' : 'text-red-500'
                }`} 
              />
              
              <div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div 
                    className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                      node.isUnlocked 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                        : 'bg-red-500/10 border-red-500/20 text-red-500'
                    }`}
                  >
                    <UserX size={22} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      className={`w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/30 border border-[var(--border-color)] transition-colors cursor-pointer ${
                        node.isUnlocked ? 'text-emerald-500 dark:text-emerald-400' : 'text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)]'
                      }`}
                      title={node.isUnlocked ? "Lock / Block Number" : "Unlock / Unblock Number"} 
                      onClick={() => toggleLock(node.id)}
                    >
                      {node.isUnlocked ? <Unlock size={15} /> : <Lock size={15} />}
                    </button>
                    <button 
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg-primary)] hover:bg-red-500/20 hover:text-red-500 dark:hover:text-red-400 border border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] transition-colors cursor-pointer"
                      onClick={() => setNodeToDelete(node)} 
                      title="Delete Record"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="relative z-10">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-wide truncate">
                    {node.name ? node.name : node.number}
                  </h2>
                  {node.name && (
                    <div className="text-xs font-semibold text-[var(--text-secondary,#94a3b8)] mt-0.5">
                      {node.number}
                    </div>
                  )}
                </div>

                <div className="mt-4 p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] relative z-10">
                  <div className="text-[9px] font-black tracking-widest text-[var(--text-secondary,#64748b)] uppercase mb-1">
                    BLOCK REASON
                  </div>
                  <p className="text-xs text-[var(--text-primary,#cbd5e1)] leading-relaxed break-words line-clamp-3">
                    {node.reason || 'No reason provided'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--border-color,rgba(255,255,255,0.06))] text-xs text-[var(--text-secondary,#94a3b8)] relative z-10">
                <Calendar size={13} className="text-[var(--text-secondary,#64748b)]" />
                <span className="text-[11px] font-medium">{node.date}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manual Block Modal */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-2xl animate-in fade-in zoom-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-color)]">
              <h2 className="text-sm font-black tracking-wider uppercase text-[var(--text-primary)] flex items-center gap-2">
                <ShieldAlert size={16} className="text-red-500" /> MANUAL BLOCK PROTOCOL
              </h2>
              <button 
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 cursor-pointer transition-colors"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary,#94a3b8)] uppercase mb-1.5">
                  TARGET MOBILE UPLINK
                </label>
                <input 
                  type="text" 
                  className="w-full px-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-red-500/60 focus:ring-1 focus:ring-red-500/60 transition-all"
                  placeholder="99999 88888" 
                  value={blockNumber}
                  onChange={(e) => setBlockNumber(e.target.value)}
                  autoFocus
                />
              </div>
              
              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary,#94a3b8)] uppercase mb-1.5">
                  INFRACTION NARRATIVE
                </label>
                <textarea 
                  className="w-full px-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-red-500/60 focus:ring-1 focus:ring-red-500/60 transition-all min-h-[90px] resize-none"
                  placeholder="Why is this node being isolated?"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                />
              </div>
              
              <button 
                className="w-full py-3 rounded-xl font-bold text-xs tracking-wider uppercase text-white shadow-lg shadow-red-500/30 flex items-center justify-center gap-2 cursor-pointer transition-all hover:brightness-110 active:scale-98"
                style={{ background: 'linear-gradient(135deg, #ef4444, #b91c1c)' }}
                onClick={handleExecuteBlock}
              >
                <AlertCircle size={16} /> EXECUTE BLOCK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Deletion Modal */}
      {nodeToDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setNodeToDelete(null)}
        >
          <div 
            className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-2xl animate-in fade-in zoom-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border-color)]">
              <h2 className="text-sm font-black tracking-wider uppercase text-red-500 flex items-center gap-2">
                <Trash2 size={16} /> CONFIRM DELETION
              </h2>
              <button 
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 cursor-pointer transition-colors"
                onClick={() => setNodeToDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            
            <p className="text-xs text-[var(--text-primary,#cbd5e1)] leading-relaxed mb-6">
              Are you sure you want to remove <strong className="text-[var(--text-primary)]">{nodeToDelete.name || nodeToDelete.number}</strong> from the blacklist? This action will permanently remove it from the database.
            </p>
            
            <div className="flex gap-3">
              <button 
                onClick={() => setNodeToDelete(null)}
                className="flex-1 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 transition-colors cursor-pointer"
              >
                CANCEL
              </button>
              <button 
                onClick={removeNode}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-red-600/30"
              >
                <Trash2 size={14} /> DELETE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Blacklist;
