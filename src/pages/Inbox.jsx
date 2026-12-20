import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Inbox as InboxIcon, 
  Star, 
  Send as SendIcon, 
  FileText, 
  Trash2, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  X, 
  Upload, 
  Paperclip, 
  Download, 
  Eye, 
  File, 
  Loader2, 
  Mail, 
  MailOpen, 
  ArrowLeft, 
  Reply, 
  Ban 
} from 'lucide-react';
import Pagination from '../components/Pagination';

const formatFileSize = (bytes) => {
  if (!bytes || isNaN(bytes)) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const formatMailDate = (dateStr) => {
  if (!dateStr) return '';
  try {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const cleanStr = String(dateStr).trim();

    // Check DD/MM/YYYY or MM/DD/YYYY (e.g. 12/11/2026, 17:20:00)
    if (cleanStr.includes('/')) {
      const firstPart = cleanStr.split(/[\s,]+/)[0];
      const parts = firstPart.split('/');
      if (parts.length === 3) {
        let p1 = parseInt(parts[0], 10);
        let p2 = parseInt(parts[1], 10);
        let day = p1;
        let monthIdx = p2 - 1;
        if (p2 > 12 && p1 <= 12) {
          day = p2;
          monthIdx = p1 - 1;
        }
        if (day >= 1 && day <= 31 && months[monthIdx]) {
          const dStr = day < 10 ? `0${day}` : `${day}`;
          return `${dStr} ${months[monthIdx]}`;
        }
      }
    }

    // Check YYYY-MM-DD or DD-MM-YYYY
    if (cleanStr.includes('-')) {
      const firstPart = cleanStr.split(/[\s,T]+/)[0];
      const parts = firstPart.split('-');
      if (parts.length === 3) {
        let day, monthIdx;
        if (parts[0].length === 4) {
          monthIdx = parseInt(parts[1], 10) - 1;
          day = parseInt(parts[2], 10);
        } else {
          day = parseInt(parts[0], 10);
          monthIdx = parseInt(parts[1], 10) - 1;
        }
        if (day >= 1 && day <= 31 && months[monthIdx]) {
          const dStr = day < 10 ? `0${day}` : `${day}`;
          return `${dStr} ${months[monthIdx]}`;
        }
      }
    }

    const d = new Date(cleanStr);
    if (!isNaN(d.getTime())) {
      const day = d.getDate();
      const dStr = day < 10 ? `0${day}` : `${day}`;
      return `${dStr} ${months[d.getMonth()]}`;
    }

    return cleanStr.slice(0, 10);
  } catch (e) {
    return dateStr;
  }
};

const parseMessageContent = (msg) => {
  if (!msg) return { cleanBody: '', msgAttachments: [], previewSnippet: '' };
  let msgAttachments = Array.isArray(msg.attachments) ? [...msg.attachments] : [];
  let cleanBody = msg.body || '';

  const legacyMatches = cleanBody.match(/\[Attachment:\s*([^\]]+)\]/gi);
  if (legacyMatches) {
    legacyMatches.forEach(tag => {
      const fn = tag.replace(/\[Attachment:\s*/i, '').replace(/\]$/, '').trim();
      if (fn && !msgAttachments.some(a => a.name === fn || a.filename === fn)) {
        msgAttachments.push({
          name: fn,
          filename: fn,
          url: `/api/uploads/${fn}`,
          size: fn === 'VE_2026_0418_ITC.pdf' ? 836112 : null
        });
      }
      cleanBody = cleanBody.replace(tag, '').trim();
    });
  }

  const previewSnippet = cleanBody.replace(/\s+/g, ' ').trim();
  return { cleanBody, msgAttachments, previewSnippet };
};

const MultiSelectDropdown = ({ value, onChange, users, systemRoles = [], placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (optValue) => {
    if (value.includes(optValue)) {
      onChange(value.filter(v => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
  };

  const roles = [
    { label: 'ALL', value: 'ROLE:ALL' },
    ...systemRoles.map(r => ({
      label: r.title.trim().toUpperCase(),
      value: `ROLE:${r.title.trim().toUpperCase()}`
    }))
  ];

  return (
    <div ref={containerRef} className="relative w-full">
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs flex items-center flex-wrap gap-1.5 cursor-pointer focus-within:border-emerald-500/50"
      >
        {value.length === 0 ? (
          <span className="text-[var(--text-secondary)]">{placeholder}</span>
        ) : (
          value.map(val => (
            <span key={val} className="px-2 py-0.5 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-500 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1.5">
              {val.replace('ROLE:', '')}
              <span onClick={(e) => { e.stopPropagation(); toggleOption(val); }} className="hover:text-emerald-600 dark:hover:text-white cursor-pointer font-black">×</span>
            </span>
          ))
        )}
      </div>
      
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl max-h-60 overflow-y-auto z-50 shadow-2xl divide-y divide-[var(--border-color)] animate-in fade-in zoom-in-95 duration-100">
          <div className="p-2 text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase">Roles</div>
          {roles.map(r => (
            <div 
              key={r.value} 
              onClick={() => toggleOption(r.value)} 
              className="px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 cursor-pointer flex items-center gap-2 transition-colors"
            >
              <input type="checkbox" checked={value.includes(r.value)} readOnly className="cursor-pointer rounded accent-emerald-500" />
              <span>{r.label}</span>
            </div>
          ))}
          
          <div className="p-2 flex items-center justify-between text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase">
            <span>Associates</span>
            <button 
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const allUsernames = users.map(u => u.username);
                const hasAll = allUsernames.every(name => value.includes(name));
                if (hasAll) {
                  onChange(value.filter(v => !allUsernames.includes(v)));
                } else {
                  onChange([...new Set([...value, ...allUsernames])]);
                }
              }}
              className="text-emerald-500 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300 font-bold uppercase cursor-pointer"
            >
              Select All
            </button>
          </div>
          {users.map(u => (
            <div 
              key={u.id || u.username} 
              onClick={() => toggleOption(u.username)} 
              className="px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--border-color)]/30 cursor-pointer flex items-center gap-2 transition-colors"
            >
              <input type="checkbox" checked={value.includes(u.username)} readOnly className="cursor-pointer rounded accent-emerald-500" />
              <span>{u.username} <span className="text-[var(--text-secondary)]">({u.status || 'Business Associate'})</span></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const Inbox = () => {
  const [activeTab, setActiveTab] = useState('INBOX');
  const [showCompose, setShowCompose] = useState(false);
  const [users, setUsers] = useState([]);
  const [systemRoles, setSystemRoles] = useState([]);
  
  useEffect(() => {
    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => setUsers(data || []))
      .catch(err => console.error('Failed to fetch users:', err));

    fetch('/api/roles?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => setSystemRoles(data || []))
      .catch(err => console.error('Failed to fetch roles:', err));
  }, []);

  const getLoggedUser = () => {
    try {
      const u = JSON.parse(sessionStorage.getItem('loggedUser'));
      return u || { username: 'Admin', status: 'ADMIN' };
    } catch(e) {
      return { username: 'Admin', status: 'ADMIN' };
    }
  };
  const currentUser = getLoggedUser();
  const isAdmin = currentUser && (currentUser.username === 'admin' || currentUser.username === 'Admin' || currentUser.status === 'Admin' || currentUser.status?.toUpperCase() === 'ADMIN');

  const [to, setTo] = useState([]);
  const [cc, setCc] = useState([]);
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState(null);

  const handleApplyTemplate = (type) => {
    const todayStr = new Date().toLocaleDateString('en-GB');
    if (type === 'half-day') {
      setSubject(`Application for Half Day Leave - ${currentUser.username}`);
      setMessageBody(`Dear Team,\n\nI am writing to request a half-day leave for ${todayStr}, due to personal reasons.\n\nI will ensure all my pending tasks for the day are managed before I leave, and I will be reachable via email/phone in case of any urgent matters.\n\nThank you for your understanding.\n\nRegards,\n${currentUser.username}`);
    } else if (type === 'full-day') {
      setSubject(`Application for Leave - ${currentUser.username} - ${todayStr}`);
      setMessageBody(`Dear Team,\n\nI am writing to request a full-day leave for ${todayStr} due to personal reasons.\n\nI will make sure all my responsibilities are handled before my leave, and I will check my messages periodically for any urgent issues.\n\nThank you for your understanding.\n\nRegards,\n${currentUser.username}`);
    } else if (type === 'early-going') {
      setSubject(`Request for Early Departure - ${currentUser.username}`);
      setMessageBody(`Dear Team,\n\nI am writing to request permission to leave early on ${todayStr} due to personal urgency.\n\nI will complete my priority tasks before leaving and coordinate with the team to ensure smooth handover of any urgent work.\n\nThank you for your support.\n\nRegards,\n${currentUser.username}`);
    }
  };

  const [messages, setMessages] = useState([]);
  const [inboxSearch, setInboxSearch] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectedMessage, setSelectedMessage] = useState(null);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedMessage(null);
    setSelectedIds(new Set());
  }, [activeTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [inboxSearch, filterDate]);

  const fetchMessages = () => {
    fetch('/api/inbox?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => setMessages(Array.isArray(data) ? data : []))
      .catch(err => console.error('Failed to fetch messages:', err));
  };

  const markAllAsRead = (showToast = false) => {
    fetch('/api/inbox/read-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser.username, role: currentUser.status })
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        setMessages(prev => prev.map(m => ({ ...m, isRead: true })));
        window.dispatchEvent(new Event('inboxMessagesUpdated'));
        if (showToast) {
          window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: 'All messages marked as read', time: Date.now(), type: 'info' } }));
        }
      }
    })
    .catch(() => {});
  };

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 5000);
    window.addEventListener('inboxMessagesUpdated', fetchMessages);
    return () => {
      clearInterval(interval);
      window.removeEventListener('inboxMessagesUpdated', fetchMessages);
    };
  }, [activeTab]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      files.forEach(f => formData.append('files', f));
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success && data.files) {
        setAttachments(prev => [...prev, ...data.files]);
      } else if (data.success && data.file) {
        setAttachments(prev => [...prev, data.file]);
      } else {
        alert(data.error || 'Failed to upload file');
      }
    } catch (err) {
      console.error('Upload error:', err);
      alert('Error uploading file: ' + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSendMessage = (isDraft = false) => {
    if (!isDraft && to.length === 0) return alert("Please select a recipient in the 'To' field.");
    if (!isDraft && !messageBody.trim() && attachments.length === 0) return alert("Message cannot be empty.");

    const existing = editingDraftId ? messages.find(m => m.id === editingDraftId) : null;
    const newMsg = {
      id: editingDraftId || Date.now(),
      to: to.join(', '),
      cc: cc.join(', '),
      subject,
      body: messageBody,
      attachments: attachments,
      sender: currentUser.username,
      date: new Date().toLocaleString(),
      isRead: false,
      status: isDraft ? 'draft' : 'sent',
      isStarred: existing?.isStarred || false,
      readBy: []
    };

    fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        fetchMessages();
        window.dispatchEvent(new Event('inboxMessagesUpdated'));
        window.dispatchEvent(new CustomEvent('crm-notification', { 
          detail: { 
            message: isDraft ? 'Draft saved' : `✉️ Message sent successfully to ${to.join(', ')}`, 
            time: Date.now(), 
            type: 'info' 
          } 
        }));
        setTo([]);
        setCc([]);
        setSubject('');
        setMessageBody('');
        setAttachments([]);
        setEditingDraftId(null);
        setShowCompose(false);
      }
    })
    .catch(err => console.error('Failed to send message:', err));
  };

  const markAsRead = (msg) => {
    const currentReadBy = Array.isArray(msg.readBy) ? [...msg.readBy] : [];
    if (myUsernameUpper && !currentReadBy.map(u => String(u).toUpperCase()).includes(myUsernameUpper)) {
      currentReadBy.push(myUsernameUpper);
    }
    const updated = { ...msg, isRead: true, readBy: currentReadBy };
    
    // Immediate optimistic update
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isRead: true, readBy: currentReadBy } : m));

    fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        window.dispatchEvent(new Event('inboxMessagesUpdated'));
      }
    })
    .catch(() => {});
  };

  const toggleStar = (id) => {
    const msg = messages.find(m => m.id === id);
    if (!msg) return;
    const updated = { ...msg, isStarred: !msg.isStarred };
    
    fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: updated.isStarred ? 'Message Starred' : 'Message Unstarred', time: Date.now(), type: 'info' } }));
        fetchMessages();
      }
    })
    .catch(err => console.error(err));
  };

  const toggleTrash = (id) => {
    const msg = messages.find(m => m.id === id);
    if (!msg) return;
    
    if (msg.status !== 'trash') {
      if (!window.confirm("Are you sure you want to move this message to the Trash?")) return;
    }

    const updated = { ...msg, status: msg.status === 'trash' ? 'sent' : 'trash' };
    
    fetch('/api/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: updated.status === 'trash' ? 'Message moved to Trash' : 'Message Restored', time: Date.now(), type: 'info' } }));
        fetchMessages();
      }
    })
    .catch(err => console.error(err));
  };

  const deletePermanent = (id) => {
    if (!window.confirm("Are you sure you want to PERMANENTLY delete this message? This action cannot be undone.")) return;

    fetch(`/api/inbox/${id}`, {
      method: 'DELETE'
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: 'Message Permanently Deleted', time: Date.now(), type: 'info' } }));
        fetchMessages();
      }
    })
    .catch(err => console.error(err));
  };

  const openDraft = (msg) => {
    setTo(msg.to ? msg.to.split(', ') : []);
    setCc(msg.cc ? msg.cc.split(', ') : []);
    setSubject(msg.subject || '');
    setMessageBody(msg.body || '');
    setAttachments(Array.isArray(msg.attachments) ? msg.attachments : []);
    setEditingDraftId(msg.id);
    setShowCompose(true);
  };

  const handleReply = (msg) => {
    if (!msg) return;
    setTo([msg.sender]);
    setCc([]);
    const cleanSub = msg.subject ? (msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`) : 'Re: (no subject)';
    setSubject(cleanSub);
    setMessageBody(`\n\n--- Original Message ---\nFrom: ${msg.sender}\nDate: ${msg.date}\n\n${msg.body || ''}`);
    setAttachments([]);
    setEditingDraftId(null);
    setShowCompose(true);
  };

  let displayMsgs = [];
  const myUsernameUpper = (currentUser.username || '').trim().toUpperCase();
  const myNameUpper = (currentUser.name || '').trim().toUpperCase();
  const myNumberUpper = (currentUser.number || currentUser.id || '').toString().trim().toUpperCase();
  const myRoleTag = `ROLE:${(currentUser.status || currentUser.role || '').trim().toUpperCase()}`;

  const isUserRecipientOf = (m) => {
    const toRaw = m.to || m.recipient || '';
    const ccRaw = m.cc || '';
    if (!toRaw && !ccRaw) return false;

    const toList = toRaw.split(',').map(s => s.trim().toUpperCase());
    const ccList = ccRaw.split(',').map(s => s.trim().toUpperCase());
    const combined = [...toList, ...ccList];

    return combined.some(target => {
      if (!target) return false;
      if (target === 'ALL' || target === 'ROLE:ALL') return true;
      if (myUsernameUpper && target === myUsernameUpper) return true;
      if (myNameUpper && target === myNameUpper) return true;
      if (myNumberUpper && target === myNumberUpper) return true;
      if (myRoleTag && target === myRoleTag) return true;
      return false;
    });
  };

  const isUserSenderOf = (m) => {
    if (!m.sender) return false;
    const senderUpper = m.sender.trim().toUpperCase();
    return (myUsernameUpper && senderUpper === myUsernameUpper) ||
           (myNameUpper && senderUpper === myNameUpper) ||
           (myNumberUpper && senderUpper === myNumberUpper);
  };

  const isUserParticipant = (m) => {
    return isUserRecipientOf(m) || isUserSenderOf(m);
  };

  if (activeTab === 'INBOX') {
    displayMsgs = messages.filter(m => {
      if (m.status === 'trash' || m.status === 'draft') return false;
      return isUserRecipientOf(m);
    });
  } else if (activeTab === 'SENT MAIL') {
    displayMsgs = messages.filter(m => 
      m.status !== 'trash' && 
      m.status !== 'draft' && 
      isUserSenderOf(m)
    );
  } else if (activeTab === 'STARRED') {
    displayMsgs = messages.filter(m => 
      m.status !== 'trash' && 
      m.isStarred && 
      isUserParticipant(m)
    );
  } else if (activeTab === 'DRAFTS') {
    displayMsgs = messages.filter(m => 
      m.status === 'draft' && 
      isUserSenderOf(m)
    );
  } else if (activeTab === 'TRASH') {
    displayMsgs = messages.filter(m => 
      m.status === 'trash' && 
      isUserParticipant(m)
    );
  }

  // Count unread for badge
  const unreadInboxCount = messages.filter(m => {
    if (m.status === 'trash' || m.status === 'draft') return false;
    const isMsgRead = (Array.isArray(m.readBy) && myUsernameUpper) 
      ? m.readBy.map(u => String(u).toUpperCase()).includes(myUsernameUpper) || !!m.isRead
      : !!m.isRead;
    return isUserRecipientOf(m) && !isMsgRead;
  }).length;

  const draftsCount = messages.filter(m => m.status === 'draft' && isUserSenderOf(m)).length;

  const navItems = [
    { id: 'INBOX', label: 'INBOX', icon: InboxIcon, badge: unreadInboxCount },
    { id: 'STARRED', label: 'STARRED', icon: Star },
    { id: 'SENT MAIL', label: 'SENT MAIL', icon: SendIcon },
    { id: 'DRAFTS', label: 'DRAFTS', icon: FileText, badge: draftsCount },
    { id: 'TRASH', label: 'TRASH', icon: Trash2 }
  ];

  if (inboxSearch.trim()) {
    const q = inboxSearch.toLowerCase();
    displayMsgs = displayMsgs.filter(m => 
      (m.subject || '').toLowerCase().includes(q) || 
      (m.body || '').toLowerCase().includes(q) || 
      (m.sender || '').toLowerCase().includes(q) ||
      (m.to || '').toLowerCase().includes(q) ||
      (m.date || '').toLowerCase().includes(q)
    );
  }

  if (filterDate) {
    const [y, m, d] = filterDate.split('-');
    const dStr1 = `${parseInt(d)}/${parseInt(m)}/${y}`;
    const dStr2 = `${parseInt(m)}/${parseInt(d)}/${y}`;
    const dStr3 = `${y}-${m}-${d}`;
    displayMsgs = displayMsgs.filter(msg => {
      if (!msg.date) return false;
      return msg.date.includes(dStr1) || msg.date.includes(dStr2) || msg.date.includes(dStr3);
    });
  }

  const paginatedMsgs = recordsPerPage >= 100000 
    ? displayMsgs 
    : displayMsgs.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage);

  const allVisibleIds = paginatedMsgs.map(m => m.id);
  const isAllSelected = allVisibleIds.length > 0 && allVisibleIds.every(id => selectedIds.has(id));
  const isSomeSelected = allVisibleIds.some(id => selectedIds.has(id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      const next = new Set(selectedIds);
      allVisibleIds.forEach(id => next.delete(id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      allVisibleIds.forEach(id => next.add(id));
      setSelectedIds(next);
    }
  };

  const toggleSelectOne = (id, e) => {
    if (e) e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBatchMarkRead = async (isRead) => {
    const targetIds = selectedIds.size > 0 ? Array.from(selectedIds) : [];
    if (targetIds.length === 0) {
      window.dispatchEvent(new CustomEvent('crm-notification', {
        detail: { message: 'Please select messages first', time: Date.now(), type: 'info' }
      }));
      return;
    }
    const targets = messages.filter(m => targetIds.includes(m.id));
    for (const msg of targets) {
      let readBy = Array.isArray(msg.readBy) ? [...msg.readBy] : [];
      if (isRead) {
        if (myUsernameUpper && !readBy.map(u => String(u).toUpperCase()).includes(myUsernameUpper)) {
          readBy.push(myUsernameUpper);
        }
      } else {
        readBy = readBy.filter(u => String(u).toUpperCase() !== myUsernameUpper);
      }
      await fetch('/api/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, isRead, readBy })
      }).catch(() => {});
    }
    setMessages(prev => prev.map(m => {
      if (!targetIds.includes(m.id)) return m;
      let readBy = Array.isArray(m.readBy) ? [...m.readBy] : [];
      if (isRead) {
        if (myUsernameUpper && !readBy.map(u => String(u).toUpperCase()).includes(myUsernameUpper)) {
          readBy.push(myUsernameUpper);
        }
      } else {
        readBy = readBy.filter(u => String(u).toUpperCase() !== myUsernameUpper);
      }
      return { ...m, isRead, readBy };
    }));
    window.dispatchEvent(new Event('inboxMessagesUpdated'));
    window.dispatchEvent(new CustomEvent('crm-notification', {
      detail: { message: `Marked ${targetIds.length} message(s) as ${isRead ? 'Read' : 'Unread'}`, time: Date.now(), type: 'info' }
    }));
  };

  const handleBatchToggleStar = async () => {
    const targetIds = selectedIds.size > 0 ? Array.from(selectedIds) : [];
    if (targetIds.length === 0) {
      window.dispatchEvent(new CustomEvent('crm-notification', {
        detail: { message: 'Please select messages first', time: Date.now(), type: 'info' }
      }));
      return;
    }
    const targets = messages.filter(m => targetIds.includes(m.id));
    const allStarred = targets.every(m => m.isStarred);
    const newStarred = !allStarred;
    for (const msg of targets) {
      await fetch('/api/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, isStarred: newStarred })
      }).catch(() => {});
    }
    setMessages(prev => prev.map(m => targetIds.includes(m.id) ? { ...m, isStarred: newStarred } : m));
    window.dispatchEvent(new Event('inboxMessagesUpdated'));
    window.dispatchEvent(new CustomEvent('crm-notification', {
      detail: { message: newStarred ? `Starred ${targetIds.length} message(s)` : `Unstarred ${targetIds.length} message(s)`, time: Date.now(), type: 'info' }
    }));
  };

  const handleBatchTrash = async () => {
    const targetIds = selectedIds.size > 0 ? Array.from(selectedIds) : [];
    if (targetIds.length === 0) {
      window.dispatchEvent(new CustomEvent('crm-notification', {
        detail: { message: 'Please select messages first', time: Date.now(), type: 'info' }
      }));
      return;
    }
    if (!window.confirm(`Move ${targetIds.length} message(s) to Trash?`)) return;
    const targets = messages.filter(m => targetIds.includes(m.id));
    for (const msg of targets) {
      await fetch('/api/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, status: 'trash' })
      }).catch(() => {});
    }
    setMessages(prev => prev.map(m => targetIds.includes(m.id) ? { ...m, status: 'trash' } : m));
    setSelectedIds(new Set());
    window.dispatchEvent(new Event('inboxMessagesUpdated'));
    window.dispatchEvent(new CustomEvent('crm-notification', {
      detail: { message: `Moved ${targetIds.length} message(s) to Trash`, time: Date.now(), type: 'info' }
    }));
  };

  const handleBatchDelete = async () => {
    const targetIds = selectedIds.size > 0 ? Array.from(selectedIds) : [];
    if (targetIds.length === 0) {
      window.dispatchEvent(new CustomEvent('crm-notification', {
        detail: { message: 'Please select messages first', time: Date.now(), type: 'info' }
      }));
      return;
    }
    if (!window.confirm(`Permanently delete ${targetIds.length} message(s)? This action cannot be undone.`)) return;
    for (const id of targetIds) {
      await fetch(`/api/inbox/${id}`, { method: 'DELETE' }).catch(() => {});
    }
    setMessages(prev => prev.filter(m => !targetIds.includes(m.id)));
    setSelectedIds(new Set());
    window.dispatchEvent(new Event('inboxMessagesUpdated'));
    window.dispatchEvent(new CustomEvent('crm-notification', {
      detail: { message: `Permanently deleted ${targetIds.length} message(s)`, time: Date.now(), type: 'info' }
    }));
  };

  return (
    <div className="w-full max-w-full flex flex-col md:flex-row h-[calc(100vh-215px)] min-h-[500px] bg-[var(--bg-secondary,#111827)] rounded-2xl border border-[var(--border-color,rgba(255,255,255,0.08))] overflow-hidden shadow-2xl font-['Inter',sans-serif]">
      {/* Left Sidebar */}
      <div className="w-full md:w-48 lg:w-52 bg-[var(--bg-secondary,#111827)]/80 border-b md:border-b-0 md:border-r border-[var(--border-color,rgba(255,255,255,0.08))] flex flex-col p-3 sm:p-4 shrink-0">
        <button 
          className="w-full py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 transition-all hover:-translate-y-0.5 active:scale-95 mb-4 text-white"
          style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
          onClick={() => { setEditingDraftId(null); setAttachments([]); setShowCompose(true); }}
        >
          <Plus size={16} strokeWidth={2.5} /> COMPOSE
        </button>

        <div className="flex flex-col gap-1 flex-1">
          {navItems.map(item => (
            <div 
              key={item.id}
              className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold tracking-wide transition-all cursor-pointer border ${
                activeTab === item.id 
                  ? 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30 shadow-2xs' 
                  : 'text-[var(--text-secondary,#94a3b8)] hover:text-[var(--text-primary)] hover:bg-slate-500/10 border-transparent'
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              <div className="flex items-center gap-2.5">
                <item.icon size={15} />
                <span>{item.label}</span>
              </div>
              {item.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950">
                  {item.badge}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-auto p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          <div className="text-[9px] font-black tracking-widest text-emerald-500 uppercase mb-0.5">ACTIVE SESSION</div>
          <div className="text-xs font-bold text-[var(--text-primary)] truncate">{currentUser.username}</div>
          <div className="text-[10px] font-medium text-[var(--text-secondary)] uppercase mt-0.5">{currentUser.status || 'USER'}</div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full bg-transparent overflow-hidden">
        {selectedMessage ? (
          /* ================= FULL EMAIL READER VIEW ================= */
          <div className="flex-1 flex flex-col min-h-0 bg-transparent overflow-hidden">
            {/* Top Reader Actions Bar */}
            <div className="p-2.5 px-4 border-b border-[var(--border-color)] flex items-center justify-between gap-3 bg-[var(--bg-secondary)]/50 shrink-0">
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setSelectedMessage(null)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>

                <div className="h-4 w-[1px] bg-[var(--border-color)] mx-1" />

                <button 
                  onClick={() => {
                    toggleStar(selectedMessage.id);
                    setSelectedMessage(prev => ({ ...prev, isStarred: !prev.isStarred }));
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 transition-colors cursor-pointer"
                  title={selectedMessage.isStarred ? 'Unstar' : 'Star'}
                >
                  <Star size={14} className={selectedMessage.isStarred ? 'text-amber-400 fill-amber-400' : 'text-slate-400 hover:text-amber-400'} />
                </button>

                <button 
                  onClick={() => {
                    const currentReadBy = (Array.isArray(selectedMessage.readBy) ? selectedMessage.readBy : [])
                      .filter(u => String(u).toUpperCase() !== myUsernameUpper);
                    const updated = { ...selectedMessage, isRead: false, readBy: currentReadBy };
                    fetch('/api/inbox', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(updated)
                    }).catch(() => {});
                    setMessages(prev => prev.map(m => m.id === selectedMessage.id ? { ...m, isRead: false, readBy: currentReadBy } : m));
                    setSelectedMessage(null);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                  title="Mark unread and return to list"
                >
                  <Mail size={13} className="text-slate-400" />
                  <span className="hidden sm:inline">Unread</span>
                </button>

                <button 
                  onClick={() => {
                    toggleTrash(selectedMessage.id);
                    setSelectedMessage(null);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                  title="Move to trash"
                >
                  <Trash2 size={13} className="text-slate-400" />
                  <span className="hidden sm:inline">Trash</span>
                </button>

                {isAdmin && (
                  <button 
                    onClick={() => {
                      deletePermanent(selectedMessage.id);
                      setSelectedMessage(null);
                    }}
                    className="px-2 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-400 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Delete permanently"
                  >
                    <X size={13} className="text-red-400" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
              </div>

              <button 
                onClick={() => handleReply(selectedMessage)}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <Reply size={13} />
                <span>Reply</span>
              </button>
            </div>

            {/* Reader Body Area */}
            {(() => {
              const { cleanBody, msgAttachments } = parseMessageContent(selectedMessage);
              return (
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                  {/* Email Subject Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[var(--border-color)]">
                    <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight">
                      {selectedMessage.subject || '(no subject)'}
                    </h1>
                    <div className="text-xs font-mono text-[var(--text-secondary)] shrink-0">
                      {selectedMessage.date}
                    </div>
                  </div>

                  {/* Sender & Recipient Information */}
                  <div className="p-3 sm:p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-black text-xs uppercase shrink-0">
                        {(selectedMessage.sender || 'U')[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)] uppercase truncate">
                          {selectedMessage.sender}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2 mt-0.5">
                          <span>to: <strong className="text-[var(--text-primary)] font-semibold">{selectedMessage.to || 'Me'}</strong></span>
                          {selectedMessage.cc && (
                            <span>cc: <strong className="text-[var(--text-primary)] font-semibold">{selectedMessage.cc}</strong></span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Message Content */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs sm:text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed shadow-xs min-h-[140px]">
                    {cleanBody || <span className="text-[var(--text-secondary)] italic">No message content.</span>}
                  </div>

                  {/* Attachments Section */}
                  {msgAttachments.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                        <Paperclip size={13} className="text-emerald-500" />
                        <span>Attachments ({msgAttachments.length})</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {msgAttachments.map((att, attIdx) => {
                          const isPdf = (att.name || '').toLowerCase().endsWith('.pdf');
                          const isImg = (att.name || '').match(/\.(jpg|jpeg|png|webp|gif|svg)$/i);
                          const downloadUrl = att.filename 
                            ? `/api/uploads/download/${encodeURIComponent(att.filename)}?name=${encodeURIComponent(att.name || att.filename)}`
                            : (att.url || `/api/uploads/${encodeURIComponent(att.name)}`);
                          const viewUrl = att.url || `/api/uploads/${encodeURIComponent(att.filename || att.name)}`;

                          return (
                            <div key={attIdx} className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                                  {isPdf ? <FileText size={15} /> : isImg ? <FileText size={15} /> : <File size={15} />}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[var(--text-primary)] truncate" title={att.name}>{att.name}</div>
                                  <div className="text-[10px] text-[var(--text-secondary)] font-mono">
                                    {att.size ? formatFileSize(att.size) : (isPdf ? 'PDF Document' : isImg ? 'Image' : 'File')}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <a 
                                  href={viewUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="px-2 py-1 rounded-md bg-slate-500/10 hover:bg-slate-500/20 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors"
                                  title="View file"
                                >
                                  <Eye size={11} />
                                  <span>View</span>
                                </a>
                                <a 
                                  href={downloadUrl} 
                                  download={att.name || 'attachment'}
                                  className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
                                  title="Download file"
                                >
                                  <Download size={11} />
                                  <span>Download</span>
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quick Reply Bar at bottom */}
                  <div className="pt-1">
                    <button 
                      onClick={() => handleReply(selectedMessage)}
                      className="px-3.5 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-emerald-500/10 hover:border-emerald-500/30 text-xs font-bold text-[var(--text-primary)] flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
                    >
                      <Reply size={14} className="text-emerald-500" />
                      <span>Reply to {selectedMessage.sender}</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* ================= GMAIL-STYLE COMPACT ROW LIST VIEW ================= */
          <div className="flex-1 flex flex-col min-h-0 bg-transparent overflow-hidden w-full max-w-full">
            {/* Unified Top Toolbar (Bulk Actions on Left + Search & Filter & Counter on Right) */}
            <div className="p-2 sm:p-2.5 px-3 sm:px-4 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]/50 flex items-center justify-between gap-2 w-full min-w-0 shrink-0">
              {/* Left: Bulk Action Buttons */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-x-auto py-0.5">
                <label className="flex items-center justify-center p-1 rounded-lg hover:bg-white/5 cursor-pointer shrink-0" title="Select all visible">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected && !isAllSelected; }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-slate-400 dark:border-slate-600 accent-emerald-500 cursor-pointer"
                  />
                </label>

                <button 
                  onClick={() => handleBatchMarkRead(true)}
                  className="px-2 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                  title="Mark selected as Read"
                >
                  <MailOpen size={12} className="text-slate-400" />
                  <span className="hidden sm:inline">Read</span>
                </button>

                <button 
                  onClick={() => handleBatchMarkRead(false)}
                  className="px-2 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                  title="Mark selected as Unread"
                >
                  <Mail size={12} className="text-slate-400" />
                  <span className="hidden sm:inline">Unread</span>
                </button>

                <button 
                  onClick={handleBatchToggleStar}
                  className="p-1 sm:px-2 sm:py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                  title="Star / Unstar selected"
                >
                  <Star size={13} className="text-amber-400 fill-amber-400" />
                </button>

                <button 
                  onClick={handleBatchTrash}
                  className="px-2 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                  title="Move selected to Trash"
                >
                  <Trash2 size={12} className="text-slate-400" />
                  <span className="hidden sm:inline">Trash</span>
                </button>

                <button 
                  onClick={handleBatchTrash}
                  className="px-2 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] hover:bg-slate-500/10 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                  title="Mark selected as Spam"
                >
                  <Ban size={12} className="text-slate-400" />
                  <span className="hidden sm:inline">Spam</span>
                </button>

                {isAdmin && (
                  <button 
                    onClick={handleBatchDelete}
                    className="px-2 py-1 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-400 flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                    title="Permanently Delete selected"
                  >
                    <X size={12} className="text-red-400" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
              </div>

              {/* Right: Search, Filter, Counter */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
                <div className="relative w-28 sm:w-36 md:w-44">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none" />
                  <input 
                    type="text" 
                    placeholder="Search..." 
                    value={inboxSearch}
                    onChange={(e) => setInboxSearch(e.target.value)}
                    className="w-full h-7 pl-7 pr-6 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:border-emerald-500 transition-all"
                  />
                  {inboxSearch && (
                    <button 
                      onClick={() => setInboxSearch('')} 
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>

                <div className="relative">
                  <button 
                    className={`h-7 px-2 rounded-lg border flex items-center gap-1 transition-colors cursor-pointer text-xs font-medium ${
                      filterDate 
                        ? 'bg-emerald-600 text-white border-emerald-500' 
                        : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`} 
                    onClick={() => setShowFilterMenu(!showFilterMenu)}
                    title={filterDate ? `Filter: ${filterDate}` : "Filter by Date"}
                  >
                    <Filter size={12} />
                  </button>
                  {showFilterMenu && (
                    <div className="absolute top-full right-0 mt-1.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl p-3 z-50 w-52 shadow-2xl animate-in fade-in zoom-in-95 duration-100">
                      <div className="text-[11px] font-bold text-[var(--text-secondary)] mb-2">Filter by Date</div>
                      <input 
                        type="date" 
                        value={filterDate} 
                        onChange={(e) => setFilterDate(e.target.value)} 
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500/50"
                      />
                      {filterDate && (
                        <button 
                          onClick={() => { setFilterDate(''); setShowFilterMenu(false); }} 
                          className="w-full mt-2 py-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/40 text-xs text-[var(--text-primary)] font-bold transition-colors cursor-pointer border border-[var(--border-color)]"
                        >
                          Clear Filter
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)] pl-1.5 sm:pl-2 border-l border-[var(--border-color)] shrink-0 font-medium">
                  <span className="font-bold text-[var(--text-primary)]">{displayMsgs.length}</span>
                  <span className="hidden lg:inline">msgs</span>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-primary)]">{activeTab}</span>
                </div>
              </div>
            </div>

            {/* Compact Message List - Fixed Table Layout so width NEVER increases */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden w-full min-w-0">
              {displayMsgs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-slate-500">
                  <InboxIcon size={64} className="opacity-20 mb-3" />
                  <div className="text-xs font-black tracking-widest uppercase">COMMUNICATION VACUUM</div>
                </div>
              ) : (
                <table className="w-full table-fixed border-collapse">
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {paginatedMsgs.map(msg => {
                      const { cleanBody, msgAttachments, previewSnippet } = parseMessageContent(msg);
                      const isMsgRead = (Array.isArray(msg.readBy) && myUsernameUpper) 
                        ? msg.readBy.map(u => String(u).toUpperCase()).includes(myUsernameUpper) || !!msg.isRead
                        : !!msg.isRead;
                      const isUnread = !isMsgRead && !isUserSenderOf(msg);
                      const isSelected = selectedIds.has(msg.id);
                      const hasAttachments = msgAttachments.length > 0;

                      const senderDisplay = activeTab === 'SENT MAIL' || activeTab === 'DRAFTS'
                        ? (msg.to || 'No Recipient')
                        : (msg.sender || 'Unknown');

                      return (
                        <tr 
                          key={msg.id}
                          onClick={() => {
                            if (activeTab === 'DRAFTS') {
                              openDraft(msg);
                            } else {
                              if (isUnread || !msg.isRead) markAsRead(msg);
                              setSelectedMessage({ ...msg, isRead: true });
                            }
                          }}
                          className={`h-11 transition-colors cursor-pointer select-none group border-b border-[var(--border-color)] ${
                            isSelected 
                              ? 'bg-emerald-500/15 dark:bg-emerald-500/20' 
                              : isUnread 
                                ? 'bg-slate-200/50 dark:bg-emerald-500/[0.08] hover:bg-slate-200/80 dark:hover:bg-emerald-500/[0.12]' 
                                : 'hover:bg-slate-500/10 bg-transparent'
                          }`}
                        >
                          {/* Checkbox Column */}
                          <td className="w-9 pl-3 pr-1 text-center" onClick={(e) => e.stopPropagation()}>
                            <input 
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => toggleSelectOne(msg.id, e)}
                              className="w-4 h-4 rounded border-slate-400 dark:border-slate-600 accent-emerald-500 cursor-pointer align-middle"
                            />
                          </td>

                          {/* Star Column */}
                          <td className="w-8 px-1 text-center" onClick={(e) => { e.stopPropagation(); toggleStar(msg.id); }}>
                            <Star 
                              size={15}
                              className={`inline cursor-pointer transition-colors ${
                                msg.isStarred ? 'text-amber-400 fill-amber-400' : 'text-slate-400 hover:text-amber-400'
                              }`}
                            />
                          </td>

                          {/* Sender Name Column */}
                          <td className="w-32 sm:w-40 md:w-44 px-2 text-xs uppercase tracking-tight truncate">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isUnread && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 inline-block" title="Unread Message" />
                              )}
                              <span className={`truncate ${isUnread ? 'font-black text-[var(--text-primary)]' : 'font-semibold text-[var(--text-secondary)]'}`}>
                                {senderDisplay}
                              </span>
                            </div>
                          </td>

                          {/* Subject & Preview Snippet Column */}
                          <td className="px-2 text-xs truncate">
                            <span className={isUnread ? 'font-black text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}>
                              {msg.subject || '(no subject)'}
                            </span>
                            <span className="mx-1.5 font-medium text-[var(--text-secondary)]">—</span>
                            <span className={`font-normal ${isUnread ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-secondary)]'}`}>
                              {previewSnippet || '(no body)'}
                            </span>
                          </td>

                          {/* Attachment Icon Column (if any) */}
                          <td className="w-7 px-1 text-center">
                            {hasAttachments && (
                              <Paperclip size={13} className="inline text-slate-400" title={`${msgAttachments.length} attachment(s)`} />
                            )}
                          </td>

                          {/* Short Date Column */}
                          <td className={`w-16 sm:w-20 pr-4 pl-1 text-right text-xs whitespace-nowrap ${isUnread ? 'font-black text-emerald-500 dark:text-emerald-400' : 'font-medium text-[var(--text-secondary)]'}`}>
                            {formatMailDate(msg.date)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Footer */}
            <div className="shrink-0 w-full min-w-0">
              <Pagination 
                totalRecords={displayMsgs.length}
                recordsPerPage={recordsPerPage}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                onRecordsPerPageChange={setRecordsPerPage}
                pageSizeOptions={[1, 2, 5, 10, 1000000]}
              />
            </div>
          </div>
        )}
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => { setShowCompose(false); setEditingDraftId(null); setAttachments([]); }}
        >
          <div 
            className="relative w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-secondary)]/50">
              <h2 className="text-xs font-black tracking-wider uppercase text-[var(--text-primary)] flex items-center gap-2">
                <SendIcon size={14} className="text-emerald-500" /> COMPOSE SECURE MESSAGE
              </h2>
              <button 
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-slate-500/10 transition-colors cursor-pointer"
                onClick={() => { setShowCompose(false); setEditingDraftId(null); setAttachments([]); }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase mb-1">To:</label>
                <MultiSelectDropdown value={to} onChange={setTo} users={users} systemRoles={systemRoles} placeholder="Select recipients..." />
              </div>

              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase mb-1">CC:</label>
                <MultiSelectDropdown value={cc} onChange={setCc} users={users} systemRoles={systemRoles} placeholder="Select CC recipients..." />
              </div>

              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase mb-1.5">LEAVE TEMPLATES:</label>
                <div className="flex flex-wrap gap-2">
                  <button 
                    type="button" 
                    onClick={() => handleApplyTemplate('half-day')} 
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Half Day Leave
                  </button>
                  <button 
                    type="button" 
                    onClick={() => handleApplyTemplate('full-day')} 
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Full Day Leave
                  </button>
                  <button 
                    type="button" 
                    onClick={() => handleApplyTemplate('early-going')} 
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Early Going Leave
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase mb-1">SUBJECT:</label>
                <input 
                  type="text" 
                  placeholder="Subject heading..." 
                  className="w-full h-10 px-3.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:border-emerald-500 transition-all"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black tracking-widest text-[var(--text-secondary)] uppercase mb-1">MESSAGE BODY:</label>
                <textarea 
                  className="w-full min-h-[140px] p-3.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:border-emerald-500 resize-none leading-relaxed transition-all"
                  placeholder="Type your message here..."
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                ></textarea>
              </div>

              {/* Attachments preview list */}
              {attachments.length > 0 && (
                <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase">
                    <Paperclip size={13} />
                    <span>Attached ({attachments.length}):</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs flex items-center gap-2 text-[var(--text-primary)]">
                        <FileText size={13} className="text-emerald-500" />
                        <span className="font-medium truncate max-w-[140px]" title={att.name}>{att.name}</span>
                        {att.size && <span className="text-[10px] text-[var(--text-secondary)] font-mono">({formatFileSize(att.size)})</span>}
                        <button 
                          type="button" 
                          className="hover:text-red-500 cursor-pointer text-[var(--text-secondary)]"
                          onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}
                          title="Remove attachment"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isUploading && (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 animate-pulse">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Uploading file(s)...</span>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]/50 flex flex-col sm:flex-row items-center justify-between gap-3">
              <input 
                type="file" 
                id="inbox-file-upload" 
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
              <button 
                type="button"
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-50"
                onClick={() => document.getElementById('inbox-file-upload')?.click()}
                disabled={isUploading}
              >
                {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>{isUploading ? 'UPLOADING...' : 'FILE IMPORT'}</span>
              </button>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button 
                  className="px-4 py-2 rounded-xl bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  onClick={() => { setShowCompose(false); setEditingDraftId(null); setAttachments([]); }}
                >
                  CANCEL
                </button>
                <button 
                  className="px-4 py-2 rounded-xl bg-[var(--bg-primary)] hover:bg-slate-500/10 border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  onClick={() => handleSendMessage(true)}
                >
                  SAVE DRAFT
                </button>
                <button 
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
                  onClick={() => handleSendMessage(false)} 
                  disabled={isUploading}
                >
                  <SendIcon size={14} /> SEND MESSAGE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inbox;
