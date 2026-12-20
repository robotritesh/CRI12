import React, { useState, useEffect } from 'react';
import { Search, MessageSquare, ChevronRight, Check, ActivitySquare, Trash2 } from 'lucide-react';

const SMSBox = () => {
  const [appChats, setAppChats] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const userStr = sessionStorage.getItem('loggedUser');
  let isAdmin = false;
  if (userStr) {
    try {
      const u = JSON.parse(userStr);
      isAdmin = u.status?.toUpperCase() === 'ADMIN';
    } catch (e) { }
  }

  if (!isAdmin) {
    return (
      <div className="p-16 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-2xl my-10 mx-auto max-w-md border border-slate-200 dark:border-slate-800 shadow-xl">
        <h2 className="text-red-500 mb-3 text-2xl font-black">🚫 ACCESS DENIED</h2>
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          You do not have administrative privileges to access the SMS Box telemetry.
        </p>
      </div>
    );
  }

  const fetchChats = () => {
    fetch('/api/chats?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAppChats(data);

          // Group by unique pairs
          const pairs = {};
          data.forEach(msg => {
            const p1 = String(msg.senderId || msg.senderName || msg.sender || 'Unknown');
            const p2 = String(msg.receiverId || msg.receiverName || msg.receiver || 'Unknown');
            const pairId = [p1, p2].sort().join('|');
            if (!pairs[pairId]) {
              pairs[pairId] = {
                id: pairId,
                user1: p1,
                user2: p2,
                messages: [],
                lastMessage: null
              };
            }
            pairs[pairId].messages.push(msg);
            pairs[pairId].lastMessage = msg;
          });

          const sortedConvs = Object.values(pairs).sort((a, b) => {
            const timeA = a.lastMessage?.timestamp ? new Date(`1970/01/01 ${a.lastMessage.timestamp}`).getTime() : 0;
            const timeB = b.lastMessage?.timestamp ? new Date(`1970/01/01 ${b.lastMessage.timestamp}`).getTime() : 0;
            return timeB - timeA;
          });

          setConversations(sortedConvs);

          // Update active conversation reference if present
          if (activeConv) {
            const updatedActive = sortedConvs.find(c => c.id === activeConv.id);
            if (updatedActive) {
              setActiveConv(updatedActive);
            }
          }
        }
      })
      .catch(e => console.error("Failed to load chats", e));
  };

  useEffect(() => {
    fetchChats();
    const interval = setInterval(fetchChats, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleDeleteConversation = async (e, conv) => {
    if (e) e.stopPropagation();
    if (!conv) return;
    if (!window.confirm(`Are you sure you want to delete conversation between ${conv.user1} and ${conv.user2}?`)) return;

    try {
      await fetch(`/api/chats/conversation/${encodeURIComponent(conv.user1)}/${encodeURIComponent(conv.user2)}`, {
        method: 'DELETE'
      });
      if (activeConv?.id === conv.id) {
        setActiveConv(null);
      }
      fetchChats();
    } catch (err) {
      console.error("Failed to delete conversation", err);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!msgId) return;
    if (!window.confirm("Are you sure you want to delete this message?")) return;

    try {
      await fetch(`/api/chats/${encodeURIComponent(msgId)}`, { method: 'DELETE' });
      fetchChats();
    } catch (err) {
      console.error("Failed to delete message", err);
    }
  };

  const filteredConversations = conversations.filter(c => {
    const u1 = String(c?.user1 || '').toLowerCase();
    const u2 = String(c?.user2 || '').toLowerCase();
    const q = String(searchQuery || '').toLowerCase();
    return u1.includes(q) || u2.includes(q);
  });

  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-slate-900 dark:text-white font-['Inter',sans-serif]">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">SMS BOX</h1>
        <div className="text-[11px] font-extrabold tracking-[2px] text-slate-500 dark:text-slate-400 uppercase mt-1">
          ADMIN SYSTEM WIDE CHAT MONITOR
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6 min-h-[calc(100vh-220px)]">
        {/* Left Pane: Conversation List */}
        <div className="w-full md:w-96 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 shadow-sm">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 relative bg-slate-50 dark:bg-slate-950/50">
            <Search size={16} className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] md:max-h-none">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No conversations found.
              </div>
            ) : (
              filteredConversations.map(conv => {
                const isActive = activeConv?.id === conv.id;
                return (
                  <div
                    key={conv.id}
                    className={`p-4 flex items-center justify-between gap-3 cursor-pointer transition-all hover:bg-slate-100/70 dark:hover:bg-slate-800/50 ${isActive ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-l-4 border-l-emerald-500 font-semibold' : ''
                      }`}
                    onClick={() => setActiveConv(conv)}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0 border border-emerald-500/20">
                      <MessageSquare size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{String(conv.user1 || 'UNKNOWN').toUpperCase()}</span>
                        <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">&</span>
                        <span className="truncate">{String(conv.user2 || 'UNKNOWN').toUpperCase()}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{conv.lastMessage?.senderName || 'User'}: </span>
                        <span>
                          {(conv.lastMessage?.text || '').length > 30 ? (conv.lastMessage?.text || '').substring(0, 30) + '...' : (conv.lastMessage?.text || '')}
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {conv.lastMessage?.timestamp || ''}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                          onClick={(e) => handleDeleteConversation(e, conv)}
                          title="Delete Conversation"
                        >
                          <Trash2 size={13} />
                        </button>
                        <ChevronRight size={14} className="text-slate-400 dark:text-slate-500" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Chat Transcript */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {activeConv ? (
            <div className="flex-1 flex flex-col h-full">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950/50">
                <div>
                  <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">CONVERSATION TRANSCRIPT</h3>
                  <div className="flex items-center gap-2 mt-2 text-xs font-bold">
                    <span className="px-3 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/25">
                      {String(activeConv.user1 || '').toUpperCase()}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 font-bold">⇄</span>
                    <span className="px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      {String(activeConv.user2 || '').toUpperCase()}
                    </span>
                  </div>
                </div>
                <button
                  className="px-3.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
                  onClick={(e) => handleDeleteConversation(e, activeConv)}
                  title="Delete full conversation history"
                >
                  <Trash2 size={13} /> Delete Conversation
                </button>
              </div>

              <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-4 bg-slate-50/50 dark:bg-slate-950/40">
                {activeConv.messages.map((msg, idx) => {
                  const isUser1 = msg.senderId === activeConv.user1;
                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex ${isUser1 ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`relative group max-w-lg p-4 rounded-2xl shadow-xs border ${isUser1
                            ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-tl-xs text-left'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40 rounded-tr-xs text-left'
                          }`}
                      >
                        <button
                          className="absolute top-2.5 right-2.5 p-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                          onClick={() => handleDeleteMessage(msg.id)}
                          title="Delete Message"
                        >
                          <Trash2 size={12} />
                        </button>
                        <div className={`text-[10px] font-bold tracking-wider uppercase mb-1 ${isUser1 ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}>
                          {msg.senderName || msg.senderId || 'User'}
                        </div>
                        <div className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed pr-6">
                          {msg.text || ''}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-2 flex items-center justify-end gap-1">
                          <span>{msg.timestamp || ''}</span>
                          <Check size={12} className="text-emerald-600 dark:text-emerald-400" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/20">
                <ActivitySquare size={32} />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1.5">
                MONITORING MODE ACTIVE
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                Select a conversation from the sidebar to view the full live transcript.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SMSBox;
