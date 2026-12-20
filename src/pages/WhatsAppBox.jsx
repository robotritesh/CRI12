import React, { useState, useEffect, useRef } from 'react';
import { Search, Send, Phone, MessageCircle, Check, CheckCheck, Image, FileText, Mic, Video, MapPin, RefreshCw } from 'lucide-react';

const WhatsAppBox = () => {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const userStr = sessionStorage.getItem('loggedUser');
  let loggedUser = null;
  try { loggedUser = userStr ? JSON.parse(userStr) : null; } catch(e) {}
  const agentName = loggedUser?.name || loggedUser?.username || 'Agent';
  const myUsername = loggedUser?.username || '';
  const isAdmin = loggedUser && loggedUser.status && loggedUser.status.toUpperCase() === 'ADMIN';

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchConversations = () => {
    fetch(`/api/whatsapp/conversations?t=${Date.now()}&agentUsername=${encodeURIComponent(myUsername)}&isAdmin=${isAdmin}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setConversations(data);
          if (activeConv) {
            const updated = data.find(c => c.contactNumber === activeConv.contactNumber);
            if (updated) setMessages([...updated.messages].reverse());
          }
        }
        setLoading(false);
      })
      .catch(e => { console.error('Fetch error:', e); setLoading(false); });
  };

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 4000);
    return () => clearInterval(interval);
  }, [activeConv?.contactNumber]);

  useEffect(() => { scrollToBottom(); }, [messages]);

  const openConversation = (conv) => {
    setActiveConv(conv);
    setMessages([...conv.messages].reverse());
    if (conv.unreadCount > 0) {
      fetch('/api/whatsapp/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: conv.contactNumber })
      });
    }
  };

  const sendMessage = async () => {
    if (!replyText.trim() || !activeConv || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: activeConv.contactNumber, message: replyText.trim(), agentName })
      });
      const data = await res.json();
      if (data.success) { setReplyText(''); fetchConversations(); }
      else alert('Send failed: ' + (data.error || 'Unknown error'));
    } catch(e) { alert('Network error: ' + e.message); }
    setSending(false);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const getStatusIcon = (msg) => {
    if (msg.direction === 'inbound') return null;
    if (msg.status === 'read') return <CheckCheck size={12} className="text-[#25D366]" />;
    if (msg.status === 'delivered') return <CheckCheck size={12} className="opacity-50" />;
    return <Check size={12} className="opacity-50" />;
  };

  const getMediaIcon = (type) => {
    if (type === 'image') return <Image size={14} />;
    if (type === 'audio') return <Mic size={14} />;
    if (type === 'video') return <Video size={14} />;
    if (type === 'document') return <FileText size={14} />;
    if (type === 'location') return <MapPin size={14} />;
    return null;
  };

  const formatTime = (timestamp) => {
    try {
      const d = new Date(timestamp);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      if (isToday) return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' +
             d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } catch(e) { return ''; }
  };

  const filteredConvs = conversations.filter(c =>
    (c.profileName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.contactNumber || '').includes(searchQuery)
  );

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">WHATSAPP BOX</h1>
          <div className="text-[11px] font-extrabold tracking-[2px] text-[var(--text-secondary)] uppercase mt-1">
            WHATSAPP BUSINESS MESSAGING
          </div>
        </div>
        <button 
          className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shadow-sm"
          onClick={fetchConversations} 
          title="Refresh"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-6 min-h-[calc(100vh-220px)]">
        {/* Left Pane: Conversations List */}
        <div className="w-full md:w-96 flex flex-col bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-color)] overflow-hidden shrink-0 shadow-sm">
          <div className="p-3 border-b border-[var(--border-color)] relative bg-[var(--bg-secondary)]/50">
            <Search size={16} className="absolute left-6 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none" />
            <input 
              type="text" 
              placeholder="Search contacts..." 
              value={searchQuery} 
              onChange={e => setSearchQuery(e.target.value)} 
              className="w-full h-10 pl-9 pr-3 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
            />
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-color)] max-h-[600px] md:max-h-none">
            {loading ? (
              <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
                Loading conversations...
              </div>
            ) : filteredConvs.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center justify-center text-[var(--text-secondary)]">
                <MessageCircle size={32} className="opacity-30 mb-2" />
                <div className="text-xs">No conversations yet</div>
              </div>
            ) : (
              filteredConvs.map(conv => {
                const isActive = activeConv?.contactNumber === conv.contactNumber;
                return (
                  <div 
                    key={conv.contactNumber} 
                    className={`p-4 flex items-center justify-between gap-3 cursor-pointer transition-all hover:bg-slate-500/10 ${
                      isActive ? 'bg-emerald-500/10 border-l-4 border-l-[#25D366] font-semibold' : ''
                    }`} 
                    onClick={() => openConversation(conv)}
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm bg-[#25D366]/15 text-[#25D366] border border-[#25D366]/20 shrink-0">
                      {(conv.profileName || conv.contactNumber).charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {conv.crmContactName || conv.profileName || conv.contactNumber}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                        +{conv.contactNumber}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate mt-1">
                        {conv.lastMessage?.direction === 'outbound' && <span className="text-emerald-600 dark:text-[#25D366] font-semibold">You: </span>}
                        {(conv.lastMessage?.text || '').substring(0, 35)}{(conv.lastMessage?.text || '').length > 35 ? '...' : ''}
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                      <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                        {formatTime(conv.lastMessage?.timestamp)}
                      </div>
                      {conv.unreadCount > 0 && (
                        <div className="w-5 h-5 rounded-full bg-[#25D366] text-slate-900 text-[10px] font-black flex items-center justify-center shadow-md">
                          {conv.unreadCount}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Chat */}
        <div className="flex-1 flex flex-col bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-color)] overflow-hidden shadow-sm">
          {activeConv ? (
            <div className="flex-1 flex flex-col h-full">
              <div className="p-4 border-b border-[var(--border-color)] flex items-center justify-between gap-4 bg-[var(--bg-secondary)]/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm bg-[#25D366]/15 text-[#25D366] border border-[#25D366]/20 shrink-0">
                    {(activeConv.profileName || activeConv.contactNumber).charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {activeConv.crmContactName || activeConv.profileName || activeConv.contactNumber}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                      +{activeConv.contactNumber}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="w-10 h-10 rounded-xl border border-[#25D366]/40 flex items-center justify-center text-[#25D366] bg-[#25D366]/10 hover:bg-[#25D366]/20 transition-all cursor-pointer shadow-sm"
                    title="Call via GSM"
                    onClick={() => {
                      const num = activeConv.contactNumber;
                      const dialNum = num.slice(-10);
                      window.dispatchEvent(new CustomEvent('crm-autodial', { detail: { number: dialNum, name: activeConv.crmContactName || activeConv.profileName || num } }));
                      window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: '📞 Calling ' + (activeConv.crmContactName || dialNum) + ' via GSM...', time: Date.now() } }));
                    }}
                  >
                    <Phone size={18} />
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-3 bg-[var(--bg-primary)]/40">
                {messages.map((msg, idx) => {
                  const isOutbound = msg.direction === 'outbound';
                  return (
                    <div 
                      key={msg.id || idx} 
                      className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}
                    >
                      <div 
                        className={`max-w-lg p-3.5 rounded-2xl shadow-sm border ${
                          isOutbound 
                            ? 'bg-emerald-50 dark:bg-[#054640] border-emerald-300 dark:border-[#25D366]/30 rounded-tr-xs text-[var(--text-primary)]' 
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] rounded-tl-xs text-[var(--text-primary)]'
                        }`}
                      >
                        {isOutbound && msg.agentName && (
                          <div className="text-[10px] font-bold text-emerald-600 dark:text-[#25D366] mb-1 uppercase tracking-wider">
                            {msg.agentName}
                          </div>
                        )}
                        {msg.type !== 'text' && (
                          <div className="mb-1 text-[var(--text-secondary)]">
                            {getMediaIcon(msg.type)}
                          </div>
                        )}
                        <div className="text-xs whitespace-pre-wrap leading-relaxed text-[var(--text-primary)]">
                          {msg.text}
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[10px] font-mono text-[var(--text-secondary)] mt-1">
                          <span>{formatTime(msg.timestamp)}</span>
                          {getStatusIcon(msg)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Input Box */}
              <div className="p-3 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]/50 flex items-center gap-3">
                <textarea 
                  className="flex-1 px-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 resize-none min-h-[42px] max-h-32 transition-all"
                  placeholder="Type a message..." 
                  value={replyText} 
                  onChange={e => setReplyText(e.target.value)} 
                  onKeyPress={handleKeyPress} 
                  rows={1} 
                />
                <button 
                  className={`w-10 h-10 rounded-xl bg-[#25D366] hover:bg-[#1faa53] text-slate-900 flex items-center justify-center transition-all cursor-pointer shadow-lg shadow-[#25D366]/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 font-bold ${
                    sending ? 'animate-pulse' : ''
                  }`} 
                  onClick={sendMessage} 
                  disabled={sending || !replyText.trim()}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-[var(--text-secondary)] bg-[var(--bg-surface)]">
              <div className="w-16 h-16 rounded-2xl bg-[#25D366]/10 text-[#25D366] flex items-center justify-center mb-4 border border-[#25D366]/20">
                <MessageCircle size={36} />
              </div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                WHATSAPP BOX
              </h2>
              <p className="text-xs text-[var(--text-secondary)] max-w-xs mb-6 leading-relaxed">
                Select a conversation from the sidebar to start live messaging
              </p>
              <div className="flex items-center gap-6">
                <div className="flex flex-col items-center p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] min-w-[120px] shadow-sm">
                  <span className="text-xl font-black text-[var(--text-primary)]">{conversations.length}</span>
                  <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase mt-1">Conversations</span>
                </div>
                <div className="flex flex-col items-center p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] min-w-[120px] shadow-sm">
                  <span className="text-xl font-black text-[#25D366]">{conversations.reduce((a, c) => a + c.unreadCount, 0)}</span>
                  <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase mt-1">Unread</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WhatsAppBox;
