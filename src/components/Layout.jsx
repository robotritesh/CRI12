import Sidebar from './Sidebar';
import Navbar from './Navbar';
import GlobalSubHeader from './GlobalSubHeader';
import { Outlet, useNavigate } from 'react-router-dom';
import React, { useEffect, useState, useRef } from 'react';
import { X, Phone, ExternalLink, Clock, AlertTriangle } from 'lucide-react';
import systemLogger from '../utils/logger';
import sipService from '../services/sipService';
import CallWidget from './CallWidget';

const ToastContainer = () => {
  const [toasts, setToasts] = React.useState([]);

  React.useEffect(() => {
    const handler = (e) => {
      const newToast = { id: Date.now() + Math.random(), message: e.detail.message, type: e.detail.type || 'info' };
      setToasts(prev => [...prev, newToast]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== newToast.id));
      }, 5000);
    };
    window.addEventListener('crm-notification', handler);
    return () => window.removeEventListener('crm-notification', handler);
  }, []);

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <div style={{ position: 'fixed', bottom: '20px', right: '20px', zIndex: 999999, display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background: t.type === 'system' ? '#f43f5e' : 'var(--bg-secondary)',
          color: t.type === 'system' ? '#ffffff' : 'var(--text-primary)',
          padding: '14px 16px 14px 20px',
          borderRadius: '12px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          border: '1px solid var(--border-color)',
          borderLeft: `5px solid ${t.type === 'system' ? '#ffffff' : '#13b782'}`,
          animation: 'slideInRight 0.3s ease-out forwards',
          maxWidth: '380px',
          minWidth: '260px',
          fontWeight: 600,
          fontSize: '13px',
          lineHeight: '1.4',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}>
          <span style={{ flex: 1, wordBreak: 'break-word' }}>{t.message}</span>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '6px',
              transition: 'all 0.15s ease',
              flexShrink: 0
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.background = 'transparent';
            }}
            title="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <style>{`@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
    </div>
  );
};

const Layout = ({ onLogout, loggedUser, setLoggedUser }) => {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 1024 : true);
  const [selectedManagerFilter, setSelectedManagerFilter] = useState('ALL');
  const [managers, setManagers] = useState([]);
  const [globalTeams, setGlobalTeams] = useState([]);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [subordinateMap, setSubordinateMap] = useState({});
  const [subordinateUsernamesMap, setSubordinateUsernamesMap] = useState({});
  const [activeCelebration, setActiveCelebration] = useState(null);
  const [expiredAlerts, setExpiredAlerts] = useState([]);

  const userRole = (loggedUser?.status || loggedUser?.role || '').trim().toUpperCase();
  const isAdminUser = userRole === 'ADMIN' || (loggedUser?.username || '').toLowerCase() === 'admin' || (loggedUser?.number || '').toLowerCase() === 'admin';

  const isContactCreator = (contact, user) => {
    if (!user || !contact) return false;
    const uRole = (user?.status || user?.role || '').trim().toUpperCase();
    if (uRole === 'ADMIN' || (user?.username || '').toLowerCase() === 'admin' || (user?.number || '').toLowerCase() === 'admin') {
      return false;
    }

    const userAliases = new Set();
    const addAlias = (val) => {
      if (!val) return;
      const str = String(val).trim().toLowerCase();
      if (!str) return;
      userAliases.add(str);
      userAliases.add(str.replace(/_/g, ' '));
      userAliases.add(str.replace(/\s+/g, '_'));
    };

    addAlias(user.username);
    addAlias(user.number);
    addAlias(user.name);
    if (user.id) addAlias(String(user.id));

    const creatorValues = [
      contact.followUpCreatedBy,
      contact.trialCreatedBy,
      contact.createdBy,
      contact.assignedTo
    ].filter(Boolean);

    if (creatorValues.length === 0) return false;

    return creatorValues.some(val => {
      const s = String(val).trim().toLowerCase();
      return userAliases.has(s) || userAliases.has(s.replace(/_/g, ' ')) || userAliases.has(s.replace(/\s+/g, '_'));
    });
  };

  const parseDateToYMD = (dateVal) => {
    if (!dateVal) return null;
    const str = String(dateVal).trim();
    if (!str) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const parts = str.split(/[\/\-]/);
    if (parts.length === 3 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const offset = d.getTimezoneOffset() * 60000;
      return new Date(d.getTime() - offset).toISOString().split('T')[0];
    }
    return null;
  };

  const parseTimeToMinutes = (timeStr) => {
    if (!timeStr) return null;
    const str = String(timeStr).trim().toUpperCase();
    if (!str) return null;

    const isPM = str.includes('PM');
    const isAM = str.includes('AM');
    const clean = str.replace(/[^0-9:]/g, '');
    const parts = clean.split(':');
    if (parts.length >= 2) {
      let hours = parseInt(parts[0], 10);
      const minutes = parseInt(parts[1], 10);
      if (isNaN(hours) || isNaN(minutes)) return null;
      if (isPM && hours < 12) hours += 12;
      if (isAM && hours === 12) hours = 0;
      return hours * 60 + minutes;
    }
    return null;
  };

  const playAlertSound = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {
      // Audio context might be restricted before interaction
    }
  };

  const handleDismissSingleAlert = (contactId) => {
    if (!loggedUser) return;
    const today = new Date();
    const tzOffset = today.getTimezoneOffset() * 60000;
    const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
    const userKey = (loggedUser.username || loggedUser.number || 'user').toLowerCase().replace(/\s+/g, '_');
    const dismissedKey = `dismissedExpiredAlerts_${userKey}_${todayStr}`;
    const dismissed = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
    
    const target = expiredAlerts.find(c => c.id === contactId);
    const targetDate = target ? (target.expirationDate || target.followUpDate || target.executionDate || '') : '';
    const itemKey = target ? `${target.id}_${targetDate}_${target.followUpTime || target.time || ''}` : String(contactId);

    const updated = [...new Set([...dismissed, itemKey, String(contactId)])];
    localStorage.setItem(dismissedKey, JSON.stringify(updated));
    setExpiredAlerts(prev => prev.filter(c => c.id !== contactId));
  };

  const handleDismissAllAlerts = () => {
    if (!loggedUser) return;
    const today = new Date();
    const tzOffset = today.getTimezoneOffset() * 60000;
    const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
    const userKey = (loggedUser.username || loggedUser.number || 'user').toLowerCase().replace(/\s+/g, '_');
    const dismissedKey = `dismissedExpiredAlerts_${userKey}_${todayStr}`;
    const dismissed = JSON.parse(localStorage.getItem(dismissedKey) || '[]');

    const newKeys = expiredAlerts.map(c => {
      const targetDate = c.expirationDate || c.followUpDate || c.executionDate || '';
      return [`${c.id}_${targetDate}_${c.followUpTime || c.time || ''}`, String(c.id)];
    }).flat();

    const updated = [...new Set([...dismissed, ...newKeys])];
    localStorage.setItem(dismissedKey, JSON.stringify(updated));
    setExpiredAlerts([]);
  };

  const launchConfetti = () => {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '999999';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const colors = ['#f43f5e', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
    const particles = [];

    for (let i = 0; i < 150; i++) {
      particles.push({
        x: width / 2,
        y: height / 2,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.7) * 20 - 5,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        opacity: 1
      });
    }

    const addSideStream = (x, dir) => {
      for (let i = 0; i < 40; i++) {
        particles.push({
          x: x,
          y: height,
          vx: (Math.random() * 8 + 4) * dir,
          vy: -Math.random() * 18 - 12,
          size: Math.random() * 8 + 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * 360,
          rotationSpeed: (Math.random() - 0.5) * 10,
          opacity: 1
        });
      }
    };
    addSideStream(0, 1);
    addSideStream(width, -1);

    let active = true;
    const anim = () => {
      if (!active) return;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.45;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.rotation += p.rotationSpeed;

        if (p.y > height + 20) {
          p.opacity = 0;
        } else if (p.y > height - 120) {
          p.opacity = Math.max(0, p.opacity - 0.025);
        }

        if (p.opacity > 0) {
          alive++;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation * Math.PI / 180);
          ctx.globalAlpha = p.opacity;
          ctx.fillStyle = p.color;
          if (Math.random() > 0.5) {
            ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      });

      if (alive > 0) {
        requestAnimationFrame(anim);
      } else {
        canvas.remove();
        active = false;
      }
    };

    requestAnimationFrame(anim);

    setTimeout(() => {
      active = false;
      canvas.remove();
      window.removeEventListener('resize', handleResize);
    }, 6000);
  };

  const getSubordinateIdsRecursive = (commanderName, teamsList, usersList = []) => {
    if (!teamsList || teamsList.length === 0 || !commanderName) return [];
    
    // Create a mapping from user number to username/identity
    const numToUser = {};
    usersList.forEach(u => {
      if (u.number && u.username) {
        numToUser[String(u.number).trim().toUpperCase()] = u.username.trim().toUpperCase();
      }
    });

    const subordinates = [];
    const queue = [commanderName.trim().toUpperCase()];
    const visited = new Set(queue);

    while (queue.length > 0) {
      const currentCmd = queue.shift();
      
      const ledTeams = teamsList.filter(t => {
        const cmdr = t.commander ? t.commander.trim().toUpperCase() : '';
        return cmdr === currentCmd;
      });

      ledTeams.forEach(t => {
        (t.assignedUsers || []).forEach(subId => {
          if (!subordinates.includes(subId)) {
            subordinates.push(subId);
            
            const normalizedSubId = String(subId).trim().toUpperCase();
            const resolvedUsername = numToUser[normalizedSubId] || normalizedSubId;
            if (!visited.has(resolvedUsername)) {
              visited.add(resolvedUsername);
              queue.push(resolvedUsername);
            }
          }
        });
      });
    }
    return subordinates;
  };

  useEffect(() => {
    const fetchUsersAndTeams = () => {
      Promise.all([
        fetch('/api/users?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()),
        fetch('/api/teams?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json())
      ])
      .then(([usersData, teamsData]) => {
        if (Array.isArray(usersData) && Array.isArray(teamsData)) {
          setGlobalTeams(teamsData);

          const allUsers = usersData.map(u => ({ username: u.username, role: u.status || u.role || 'USER' }));
          
          const filteredManagers = allUsers.map(u => {
            if (!u.username) return null;
            const r = u.role.toUpperCase();
            
            // Check if this user is a commander of any team
            const team = teamsData.find(t => t.commander && t.commander.trim().toUpperCase() === u.username.trim().toUpperCase());
            
            const isManagerOrTl = r === 'MANAGER' || r === 'ASSISTANT MANAGER' || r === 'JR. ASSISTANT MANAGER' || r === 'TEAM LEADER' || r.includes('LEADER') || team;
            if (isManagerOrTl) {
              return {
                username: u.username,
                role: (team && team.name) ? team.name : u.role
              };
            }
            return null;
          }).filter(Boolean);

          setManagers(filteredManagers);

          // Compute subordinate maps recursively
          const subMap = {};
          const subUsernamesMap = {};
          
          const numToUserMap = {};
          usersData.forEach(u => {
            numToUserMap[u.number] = u.username;
            numToUserMap[u.username] = u.username;
          });

          usersData.forEach(u => {
            if (u.username) {
              const subIds = getSubordinateIdsRecursive(u.username, teamsData, usersData);
              subMap[u.username] = subIds;
              subUsernamesMap[u.username] = subIds.map(id => numToUserMap[id]).filter(Boolean);
            }
            if (u.number) {
              const subIds = getSubordinateIdsRecursive(u.username || u.number, teamsData, usersData);
              subMap[u.number] = subIds;
              subUsernamesMap[u.number] = subIds.map(id => numToUserMap[id]).filter(Boolean);
            }
          });

          setSubordinateMap(subMap);
          setSubordinateUsernamesMap(subUsernamesMap);

          // Sync logged user status/role from DB
          const currentInDb = usersData.find(u => u.number === loggedUser?.number || u.username === loggedUser?.username);
          if (currentInDb && currentInDb.status !== loggedUser?.status) {
            const updatedUser = { ...loggedUser, status: currentInDb.status };
            setLoggedUser(updatedUser);
            sessionStorage.setItem('loggedUser', JSON.stringify(updatedUser));
          }
        }
      })
      .catch(err => console.error('Failed to fetch users and teams', err));
    };

    fetchUsersAndTeams();
    
    // --- BROWSER AUTOPLAY REQUIREMENT FOR SIP.js EARLY MEDIA ---
    const handleFirstClick = async () => {
      const audio = document.getElementById("remoteAudio");
      if (audio) {
        try {
          await audio.play();
          console.log("Global audio primed for SIP early media.");
        } catch (e) {
          console.log("Audio prime error (expected if no src):", e);
        }
      }
    };
    document.addEventListener("click", handleFirstClick, { once: true });
    // -------------------------------------------------------------

    const interval = setInterval(fetchUsersAndTeams, 10000);

    window.addEventListener('usersUpdated', fetchUsersAndTeams);
    window.addEventListener('teamsUpdated', fetchUsersAndTeams);

    return () => {
      clearInterval(interval);
      window.removeEventListener('usersUpdated', fetchUsersAndTeams);
      window.removeEventListener('teamsUpdated', fetchUsersAndTeams);
    };
  }, [loggedUser]);

  const toggleSidebar = () => {
    setIsSidebarOpen(prev => !prev);
  };

  useEffect(() => {
    const handleScreenResize = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleScreenResize);
    return () => window.removeEventListener('resize', handleScreenResize);
  }, []);

  useEffect(() => {
    // Initialize SIP globally when the layout mounts
    const initGlobalSip = async () => {
      try {
        const ext = loggedUser?.extension || import.meta.env.VITE_SIP_USERNAME || '';
        const pass = loggedUser?.sipPassword || import.meta.env.VITE_SIP_PASSWORD || loggedUser?.password || '';
        console.log("🚀 LAYOUT: Initializing global SIP with extension:", ext);
        await sipService.init(ext, pass, loggedUser?.username);
        console.log("🚀 LAYOUT: Global SIP init successful!");
      } catch (error) {
        console.error("Global SIP Init Failed:", error);
      }
    };
    initGlobalSip();

    // Heartbeat to keep user ONLINE in Monitoring
    const sendHeartbeat = () => {
      if (loggedUser) {
        const isOnCall = sipService.isCallActive();
        fetch('/api/users/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: loggedUser.number || loggedUser.username, isOnCall })
        }).catch(() => {});
      }
    };
    
    // Send immediate heartbeat and then every 15 seconds for accurate status
    sendHeartbeat();
    const heartbeatInterval = setInterval(sendHeartbeat, 15000);
    
    return () => clearInterval(heartbeatInterval);
  }, [loggedUser]);

  useEffect(() => {
    const checkCelebrations = () => {
      fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
        .then(res => res.json())
        .then(contacts => {
          if (Array.isArray(contacts)) {
            const now = new Date();
            const todayDateStr = now.toDateString();
            const todayIsoDate = now.toISOString().split('T')[0];

            const highValueApproved = contacts.filter(c => {
              if (c.status !== 'SALES ORDER' || (c.approvalStatus || '').toUpperCase() !== 'APPROVED') return false;
              
              const amtStr = String(c.amount || '0').replace(/[^0-9.]/g, '');
              const amt = Number(amtStr);
              if (isNaN(amt) || amt < 20000) return false;

              // Show ONLY on the same day the order was approved. On subsequent days (day after), DO NOT show.
              let isToday = false;
              if (c.approvedAt) {
                const d = new Date(c.approvedAt);
                if (!isNaN(d.getTime())) {
                  isToday = d.toDateString() === todayDateStr;
                }
              } else if (c.executionDate) {
                const execStr = String(c.executionDate).trim().split('T')[0];
                isToday = execStr === todayIsoDate;
              } else if (c.createdAt) {
                const d = new Date(c.createdAt);
                if (!isNaN(d.getTime())) {
                  isToday = d.toDateString() === todayDateStr;
                }
              }

              return isToday;
            });

            if (highValueApproved.length > 0) {
              const userKey = loggedUser ? (loggedUser.id || loggedUser.number || loggedUser.username || 'guest') : 'guest';
              const celebrationKey = `celebratedOrders_${userKey}`;
              const celebrated = JSON.parse(localStorage.getItem(celebrationKey) || '[]');
              const seenSet = new Set(celebrated);

              // Only show orders not yet seen by this user account
              const newCelebrations = highValueApproved.filter(c => !seenSet.has(c.id));

              if (newCelebrations.length > 0) {
                const target = newCelebrations[0];
                setActiveCelebration(target);

                // Mark as seen for this specific user account
                seenSet.add(target.id);
                localStorage.setItem(celebrationKey, JSON.stringify([...seenSet]));

                setTimeout(() => launchConfetti(), 200);
              }
            }

            // Asymmetric notifications for pending sales orders (notify Approver/Admin, not creator)
            const approverModules = (() => {
              try {
                const sRoles = JSON.parse(localStorage.getItem('systemRoles') || '[]');
                const rData = sRoles.find(r => {
                  const title = (r.title || '').trim().toLowerCase();
                  const userR = (loggedUser?.role || loggedUser?.status || '').trim().toLowerCase();
                  return title === userR || (r.id && r.id.toLowerCase() === userR);
                });
                return rData?.modules || [];
              } catch(e) { return []; }
            })();

            const isApprover = loggedUser && (
              isAdminUser ||
              loggedUser.status?.toUpperCase() === 'ADMIN' || 
              loggedUser.status?.toUpperCase() === 'MANAGER' ||
              approverModules.includes('APPROVE SALES ORDERS') ||
              approverModules.includes('SALES ORDER APPROVAL') ||
              approverModules.includes('APPROVE SALES ORDER')
            );

            if (isApprover) {
              const pendingSalesOrders = contacts.filter(c => 
                c.status === 'SALES ORDER' && 
                (!c.approvalStatus || c.approvalStatus === 'PENDING') &&
                c.assignedTo !== (loggedUser.number || loggedUser.username)
              );

              if (pendingSalesOrders.length > 0) {
                const notifiedKey = `notifiedSalesOrders_${loggedUser.number || loggedUser.username}`;
                const notified = JSON.parse(localStorage.getItem(notifiedKey) || '[]');
                const newOrders = pendingSalesOrders.filter(o => !notified.includes(o.id));

                newOrders.forEach(o => {
                  window.dispatchEvent(new CustomEvent('crm-notification', { 
                    detail: { 
                      message: `🛒 New Sales Order by ${String(o.assignedTo || 'Agent').toUpperCase().replace(/_/g, ' ')}`, 
                      time: Date.now() 
                    } 
                  }));
                  notified.push(o.id);
                });

                if (newOrders.length > 0) {
                  localStorage.setItem(notifiedKey, JSON.stringify(notified));
                }
              }
            }

            // Asymmetric notifications for approved sales orders (notify creator, not approver)
            if (loggedUser) {
              const approvedSalesOrders = contacts.filter(c => 
                c.status === 'SALES ORDER' && 
                c.approvalStatus === 'APPROVED' &&
                c.assignedTo === (loggedUser.number || loggedUser.username)
              );

              if (approvedSalesOrders.length > 0) {
                const approvedKey = `notifiedApprovedSalesOrders_${loggedUser.number || loggedUser.username}`;
                const notifiedApproved = JSON.parse(localStorage.getItem(approvedKey) || '[]');
                const newApproved = approvedSalesOrders.filter(o => !notifiedApproved.includes(o.id));

                newApproved.forEach(o => {
                  window.dispatchEvent(new CustomEvent('crm-notification', { 
                    detail: { 
                      message: `Your Sales Order of ₹${Number(String(o.amount).replace(/,/g, '')).toLocaleString('en-IN')} has been APPROVED!`, 
                      time: Date.now() 
                    } 
                  }));
                  notifiedApproved.push(o.id);
                });

                if (newApproved.length > 0) {
                  localStorage.setItem(approvedKey, JSON.stringify(notifiedApproved));
                }
              }
            }
            // --- Follow Up / Free Trial Expiry Alert (ONLY CREATOR USER CRM POPUP) ---
          if (loggedUser && !isAdminUser) {
            const today = new Date();
            const tzOffset = today.getTimezoneOffset() * 60000;
            const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
            const currentMinutes = today.getHours() * 60 + today.getMinutes();

            const expired = contacts.filter(c => {
              const st = (c.status || '').toUpperCase();
              const isFollowUp = st === 'FOLLOW UP' || st === 'FOLLOW UP EXPIRED';
              const isFreeTrial = st === 'FREE TRIAL' || st === 'FREE TRIAL EXPIRED';
              if (!isFollowUp && !isFreeTrial) return false;

              // Strict creator check: ONLY creator user CRM popup show!
              if (!isContactCreator(c, loggedUser)) return false;

              const rawDate = c.expirationDate || c.followUpDate || c.executionDate;
              if (!rawDate) {
                return st === 'FOLLOW UP EXPIRED' || st === 'FREE TRIAL EXPIRED';
              }
              const targetDate = parseDateToYMD(rawDate);
              if (!targetDate) return false;

              // 1. If scheduled date is in the FUTURE (e.g. 2029, tomorrow), NEVER show alert!
              if (targetDate > todayStr) return false;

              // 2. If scheduled date was in the PAST (e.g. yesterday), it has already expired -> show alert!
              if (targetDate < todayStr) return true;

              // 3. Scheduled date is TODAY (targetDate === todayStr):
              // Alert must ONLY trigger once the scheduled time has arrived!
              const timeVal = c.followUpTime || c.time;
              if (timeVal) {
                const schedMinutes = parseTimeToMinutes(timeVal);
                if (schedMinutes !== null) {
                  // If current time has NOT reached the scheduled time yet, DO NOT show!
                  return currentMinutes >= schedMinutes;
                }
              }

              // 4. If no specific time was set for today, only trigger after 18:00 (end of workday)
              return currentMinutes >= 18 * 60;
            });

            if (expired.length > 0) {
              const userKey = (loggedUser.username || loggedUser.number || 'user').toLowerCase().replace(/\s+/g, '_');
              const dismissedKey = `dismissedExpiredAlerts_${userKey}_${todayStr}`;
              const dismissed = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
              
              const newExpired = expired.filter(c => {
                const targetDate = parseDateToYMD(c.expirationDate || c.followUpDate || c.executionDate) || '';
                const itemKey = `${c.id}_${targetDate}_${c.followUpTime || c.time || ''}`;
                return !dismissed.includes(itemKey) && !dismissed.includes(String(c.id));
              });

              if (newExpired.length > 0) {
                setExpiredAlerts(prev => {
                  const prevIds = new Set(prev.map(p => p.id));
                  const hasFresh = newExpired.some(ne => !prevIds.has(ne.id));
                  if (hasFresh && prev.length === 0) {
                    playAlertSound();
                  }
                  return newExpired;
                });
              } else {
                setExpiredAlerts([]);
              }
            } else {
              setExpiredAlerts([]);
            }
          } else {
            setExpiredAlerts([]);
          }
          // --- End Alert ---
          }
        })
        .catch(err => console.error('Failed to poll check celebrations:', err));
    };

    checkCelebrations();
    const interval = setInterval(checkCelebrations, 5000);
    window.addEventListener('contactsUpdated', checkCelebrations);

    return () => {
      clearInterval(interval);
      window.removeEventListener('contactsUpdated', checkCelebrations);
    };
  }, [loggedUser]);

  useEffect(() => {
    if (!loggedUser) return;

    const checkInbox = () => {
      fetch('/api/inbox?t=' + Date.now(), { cache: 'no-store' })
        .then(res => res.json())
        .then(messages => {
          if (Array.isArray(messages)) {
            window.dispatchEvent(new Event('inboxMessagesUpdated'));
          }
        })
        .catch(err => console.error('Failed to poll check inbox:', err));
    };

    checkInbox();
    const interval = setInterval(checkInbox, 15000);
    return () => clearInterval(interval);
  }, [loggedUser]);

  const onLogoutRef = useRef(onLogout);
  useEffect(() => {
    onLogoutRef.current = onLogout;
  }, [onLogout]);

  // 15 minutes inactivity timeout with System Logger integration
  useEffect(() => {
    if (!loggedUser) return;

    let timeoutId;
    let isExpiring = false;
    let lastActivityAt = Date.now();
    const INACTIVITY_LIMIT = 15 * 60 * 1000; // 15 minutes (900,000 ms)

    const handleInactivityLogout = async () => {
      if (isExpiring) return;
      isExpiring = true;
      if (timeoutId) clearTimeout(timeoutId);

      sessionStorage.setItem('sessionExpired', 'Session expired due to 15 minutes inactivity');
      try {
        const username = loggedUser?.username || loggedUser?.name || 'User';
        await systemLogger.log('LOGOUT', username, 'Session expired due to 15 minutes inactivity');
      } catch (e) {
        console.error('Failed to log inactivity logout:', e);
      }
      if (onLogoutRef.current) {
        onLogoutRef.current({ preserveSessionExpired: true });
      }
    };

    const resetTimer = () => {
      if (isExpiring) return;
      lastActivityAt = Date.now();
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(handleInactivityLogout, INACTIVITY_LIMIT);
    };

    const checkInactivity = () => {
      if (!isExpiring && Date.now() - lastActivityAt >= INACTIVITY_LIMIT) {
        handleInactivityLogout();
      }
    };

    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    activityEvents.forEach(evt => window.addEventListener(evt, resetTimer));
    window.addEventListener('focus', checkInactivity);
    document.addEventListener('visibilitychange', checkInactivity);

    const checkInterval = setInterval(checkInactivity, 15000);
    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      clearInterval(checkInterval);
      activityEvents.forEach(evt => window.removeEventListener(evt, resetTimer));
      window.removeEventListener('focus', checkInactivity);
      document.removeEventListener('visibilitychange', checkInactivity);
    };
  }, [loggedUser]);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar 
        isOpen={isSidebarOpen} 
        loggedUser={loggedUser} 
        onLogout={() => onLogoutRef.current && onLogoutRef.current()} 
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className={`flex-1 min-w-0 ${!isSidebarOpen ? 'lg:ml-[72px] ml-0' : 'lg:ml-[220px] ml-0'} flex flex-col transition-[margin-left] duration-300 ease-in-out h-screen bg-[var(--bg-color)] overflow-hidden`}>
        <Navbar 
          loggedUser={loggedUser} 
          setLoggedUser={setLoggedUser} 
          onLogout={() => onLogoutRef.current && onLogoutRef.current()}
          selectedManagerFilter={selectedManagerFilter} 
          setSelectedManagerFilter={setSelectedManagerFilter} 
          managers={managers} 
          globalTeams={globalTeams} 
          subordinateMap={subordinateMap}
          subordinateUsernamesMap={subordinateUsernamesMap}
          globalSearchTerm={globalSearchTerm} 
          setGlobalSearchTerm={setGlobalSearchTerm}
          toggleSidebar={toggleSidebar}
        />
        <GlobalSubHeader 
          selectedManagerFilter={selectedManagerFilter} 
          setSelectedManagerFilter={setSelectedManagerFilter} 
          managers={managers} 
          globalTeams={globalTeams} 
          subordinateMap={subordinateMap}
          subordinateUsernamesMap={subordinateUsernamesMap}
        />
        <main className="p-8 max-2xl:p-6 max-lg:p-4 max-md:p-3 2xl:p-16 flex-1 overflow-y-auto overflow-x-hidden max-w-[2560px] mx-auto w-full min-w-0">
          <Outlet context={{ 
            loggedUser, 
            setLoggedUser, 
            selectedManagerFilter, 
            setSelectedManagerFilter, 
            managers, 
            globalTeams, 
            globalSearchTerm,
            subordinateMap,
            subordinateUsernamesMap
          }} />
        </main>
      </div>
      <ToastContainer />

      {activeCelebration && (
        <div className="fixed inset-0 w-screen h-screen bg-[#080a0f]/80 backdrop-blur-md z-[999998] flex items-center justify-center animate-[fadeIn_0.4s_ease-out_forwards]">
          <div className="bg-gradient-to-br from-[#171c29]/95 to-[#0d1018]/95 border-2 border-emerald-500/30 rounded-3xl p-12 w-[90%] max-w-[500px] text-center shadow-[0_20px_80px_rgba(16,185,129,0.2),0_0_40px_rgba(0,0,0,0.6)] relative overflow-hidden animate-[zoomInScale_0.5s_cubic-bezier(0.175,0.885,0.32,1.275)_forwards]">
            <div className="inline-block bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 px-[18px] py-2 rounded-full text-xs font-extrabold tracking-widest uppercase mb-6">🎉 MEGA SALES BREAKTHROUGH 🎉</div>
            <h2 className="text-lg text-[var(--text-secondary)] font-medium tracking-wider m-0 mb-3 uppercase">CONGRATULATIONS!</h2>
            <h1 className="text-4xl font-extrabold bg-gradient-to-br from-white via-white to-emerald-200 bg-clip-text text-transparent m-0 mb-4 tracking-wide">{(activeCelebration.assignedTo || 'Unknown Employee').toUpperCase().replace(/_/g, ' ')}</h1>
            <p className="text-base text-slate-400 italic font-normal tracking-wide my-3">has generated a high-value Sales Order of</p>
            <div className="text-5xl font-black text-emerald-500 my-4 tracking-tighter drop-shadow-[0_0_20px_rgba(16,185,129,0.4)]">₹{Number(String(activeCelebration.amount).replace(/,/g, '')).toLocaleString('en-IN')}</div>
            <p className="text-[0.7rem] text-emerald-500 font-bold tracking-wider mt-4 opacity-80 uppercase">APPROVED SUCCESSFUL</p>
            <button className="w-full p-3.5 mt-8 bg-emerald-500 text-slate-950 rounded-xl text-sm font-extrabold tracking-wider cursor-pointer transition-all duration-200 shadow-[0_4px_15px_rgba(16,185,129,0.3)] hover:bg-emerald-600 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(16,185,129,0.4)] active:translate-y-0" onClick={() => {
                  const userKey = loggedUser ? (loggedUser.id || loggedUser.number || loggedUser.username || 'guest') : 'guest';
                  const celebrationKey = `celebratedOrders_${userKey}`;
                  const existing = JSON.parse(localStorage.getItem(celebrationKey) || '[]');
                  if (!existing.includes(activeCelebration.id)) {
                    existing.push(activeCelebration.id);
                    localStorage.setItem(celebrationKey, JSON.stringify(existing));
                  }
                setActiveCelebration(null);
              }}>DISMISS</button>
          </div>
        </div>
      )}

      {expiredAlerts.length > 0 && !isAdminUser && (() => {
        const hasFollowUp = expiredAlerts.some(c => {
          const st = (c.status || '').toUpperCase();
          return st === 'FOLLOW UP' || st === 'FOLLOW UP EXPIRED';
        });
        const hasFreeTrial = expiredAlerts.some(c => {
          const st = (c.status || '').toUpperCase();
          return st.includes('FREE TRIAL');
        });

        let alertTitle = 'FOLLOW-UP & TRIAL EXPIRY ALERT';
        if (hasFollowUp && !hasFreeTrial) alertTitle = 'FOLLOW-UP EXPIRY ALERT';
        else if (hasFreeTrial && !hasFollowUp) alertTitle = 'FREE TRIAL EXPIRY ALERT';

        const typeText = hasFollowUp && hasFreeTrial ? 'Follow-up / Free trial' : hasFreeTrial ? 'Free trial' : 'Follow-up';

        const today = new Date();
        const tzOffset = today.getTimezoneOffset() * 60000;
        const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];

        return (
          <div className="fixed inset-0 w-screen h-screen bg-[#080a0f]/75 backdrop-blur-sm z-[999997] flex items-center justify-center animate-[fadeIn_0.35s_ease-out_forwards]">
            <div className="relative bg-gradient-to-br from-[#171c29]/98 to-[#0d1018]/98 border border-emerald-500/40 rounded-[20px] px-10 pt-9 pb-8 w-[90%] max-w-[540px] max-h-[85vh] flex flex-col gap-0 shadow-[0_20px_70px_rgba(0,0,0,0.6),0_0_30px_rgba(16,185,129,0.15)] overflow-hidden animate-[zoomInScale_0.4s_cubic-bezier(0.175,0.885,0.32,1.275)_forwards]">
              <button 
                type="button" 
                className="absolute top-[18px] right-[18px] bg-white/[0.08] border border-white/15 text-slate-400 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 z-10 hover:bg-rose-500/20 hover:text-rose-500 hover:border-rose-500/40 hover:scale-105" 
                onClick={handleDismissAllAlerts}
                title="Dismiss Alert"
              >
                <X size={18} />
              </button>

              <div className="flex flex-col items-center text-center mb-5">
                <div className="text-5xl mb-2.5 text-emerald-500 animate-pulse">⚠️</div>
                <div className="inline-block text-[0.65rem] font-extrabold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-[3px] rounded-full tracking-wider uppercase mb-2">CREATOR POPUP • ONLY YOUR FOLLOW-UPS</div>
                <h2 className="text-lg font-black text-emerald-500 tracking-wider uppercase m-0 mb-1.5">{alertTitle}</h2>
                <p className="text-xs text-slate-400 font-medium tracking-wide">
                  {expiredAlerts.length} {typeText} record{expiredAlerts.length > 1 ? 's have' : ' has'} reached expiration or due date today.
                </p>
              </div>

              <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent mb-4 shrink-0" />

              <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[300px] pr-1 mb-5">
                {expiredAlerts.map(c => {
                  const st = (c.status || '').toUpperCase();
                  const isFreeTrial = st.includes('FREE TRIAL');
                  const badgeClass = isFreeTrial ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/40' : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30';
                  const badgeLabel = isFreeTrial ? 'Free Trial' : 'Follow Up';
                  const targetDate = parseDateToYMD(c.expirationDate || c.followUpDate || c.executionDate) || c.expirationDate;
                  const isToday = targetDate === todayStr;
                  const isExpiredPast = targetDate && targetDate < todayStr;
                  const timeVal = c.followUpTime || c.time;

                  return (
                    <div className="flex items-center gap-3 bg-white/[0.04] border border-white/[0.07] rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white/[0.07]" key={c.id}>
                      <span className={`inline-flex items-center justify-center text-[0.6rem] font-extrabold tracking-wider px-2 py-[3px] rounded-full uppercase shrink-0 whitespace-nowrap ${badgeClass}`}>{badgeLabel}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-100 truncate">{c.name || 'Organization / Client'}</span>
                          {c.phone && (
                            <span className="inline-flex items-center text-xs text-sky-400 font-semibold bg-sky-400/10 px-1.5 py-0.5 rounded shrink-0">
                              <Phone size={12} style={{ marginRight: '4px' }} />
                              {c.phone}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-400 mt-0.5">
                          {isToday ? (
                            <span style={{ color: '#10b981', fontWeight: 700 }}>
                              ⏰ Due Now{timeVal ? ` (${timeVal})` : ''}
                            </span>
                          ) : isExpiredPast ? (
                            <span style={{ color: '#f87171', fontWeight: 700 }}>
                              ⚠️ Expired on {targetDate}{timeVal ? ` (${timeVal})` : ''}
                            </span>
                          ) : (
                            <span>Expiration: {targetDate}{timeVal ? ` at ${timeVal}` : ''}</span>
                          )}
                          {c.location && (
                            <span style={{ marginLeft: '8px', opacity: 0.7 }}>• {c.location}</span>
                          )}
                        </div>

                        {c.description && (
                          <div className="text-xs text-slate-400 italic mt-1 truncate">
                            "{c.description.length > 80 ? c.description.slice(0, 80) + '...' : c.description}"
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {c.phone && (
                          <button
                            type="button"
                            className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-all hover:bg-emerald-500 hover:text-white hover:scale-110"
                            title={`Call ${c.phone}`}
                            onClick={() => {
                              try {
                                sipService.makeCall(c.phone);
                              } catch (err) {
                                console.error('Call failed:', err);
                              }
                            }}
                          >
                            <Phone size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="bg-white/[0.05] border border-white/10 text-slate-500 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-all hover:bg-rose-500/20 hover:text-rose-500 hover:border-rose-500/40"
                          title="Dismiss item"
                          onClick={() => handleDismissSingleAlert(c.id)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2.5 shrink-0">
                <button
                  type="button"
                  className="flex-1 p-3 bg-white/[0.06] text-slate-400 border border-white/10 rounded-xl text-xs font-bold tracking-wider cursor-pointer uppercase transition-colors hover:bg-white/10 hover:text-slate-100"
                  onClick={handleDismissAllAlerts}
                >
                  Dismiss All
                </button>
                <button
                  type="button"
                  className="flex-[2] p-3 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-xl text-xs font-extrabold tracking-wider cursor-pointer uppercase transition-all shadow-[0_4px_15px_rgba(16,185,129,0.3)] hover:from-emerald-400 hover:to-emerald-500 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(16,185,129,0.4)] active:translate-y-0"
                  onClick={() => {
                    handleDismissAllAlerts();
                    navigate(hasFreeTrial && !hasFollowUp ? '/freetrial' : '/followup');
                  }}
                >
                  <ExternalLink size={15} style={{ marginRight: '6px' }} />
                  View in {hasFreeTrial && !hasFollowUp ? 'Free Trial' : 'Follow Up'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Global Call Widget for Incoming, Outgoing, and Extension Calling */}
      <CallWidget />
    </div>
  );
};

export default Layout;
