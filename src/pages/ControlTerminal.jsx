import React, { useState, useEffect } from 'react';
import { Terminal, Settings, UserPlus, UserCheck, Database, Share2, Activity, TerminalSquare, ActivitySquare, Eye, EyeOff, Edit2, Trash2, X, Shield, Layers, Target, Plus, Network, Radio, Star, Users, CheckCircle2, ArrowRight, Zap, Volume2, Mic, Search, Phone, PhoneCall, KeyRound, ArrowLeft } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import sipService from '../services/sipService';
import './ControlTerminal.css';
import SettingsLeads from './SettingsLeads';
import SettingsCRM from './SettingsCRM';
import SipTrunk from './SipTrunk';
import CallingExtension from './CallingExtension';
import Pagination from '../components/Pagination';

import { INITIAL_ROLES, MODULE_CATEGORIES } from '../config/roles';

// Helper to recursively get all users in a team's scope (hierarchical roll-up)
const getTeamAllScopeUsers = (team, allTeams, allUsers) => {
  if (!team) return [];
  
  let scopeUsers = [];
  let visitedTeams = new Set([team.id]);
  
  const resolve = (currentTeam) => {
    // 1. Add commander if not already added
    if (currentTeam.commander && currentTeam.commander !== 'UNASSIGNED') {
      const commanderUser = allUsers.find(u => (u.username || '').trim().toLowerCase() === currentTeam.commander.trim().toLowerCase());
      if (commanderUser && !scopeUsers.some(su => su.number === commanderUser.number)) {
        scopeUsers.push(commanderUser);
      }
    }
    
    // 2. Add direct members
    const directMemberIds = currentTeam.assignedUsers || [];
    const directMembers = allUsers.filter(u => directMemberIds.includes(u.number));
    
    directMembers.forEach(member => {
      if (!scopeUsers.some(su => su.number === member.number)) {
        scopeUsers.push(member);
      }
      
      // 3. If this member is a commander of ANY sub-team, recursively add that team's members
      // This covers Team Leaders, Assistant Managers, and any other role that leads a sub-team
      const subTeam = allTeams.find(t => t.commander && t.commander.trim().toLowerCase() === (member.username || '').trim().toLowerCase());
      if (subTeam && !visitedTeams.has(subTeam.id)) {
        visitedTeams.add(subTeam.id);
        resolve(subTeam);
      }
    });
  };
  
  resolve(team);
  return scopeUsers;
};

const ControlTerminal = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  
  const normalizeTab = (tab) => {
    if (!tab) return 'hub';
    const lower = tab.toLowerCase();
    if (lower === 'create-team' || lower === 'teams' || lower === 'team' || lower === 'create_team' || lower === 'createteam') return 'architecture';
    return tab;
  };

  const [activeTab, setActiveTab] = useState(() => normalizeTab(tabParam));

  useEffect(() => {
    if (tabParam) {
      setActiveTab(normalizeTab(tabParam));
    } else {
      setActiveTab('hub');
    }
  }, [tabParam]);
  const [authorityData, setAuthorityData] = useState([]);
  const [editingEntity, setEditingEntity] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisionFormData, setProvisionFormData] = useState({ name: '', username: '', password: '', extension: '', sipPassword: '', role: 'Business Associate', target: '120000' });
  const [teamTarget, setTeamTarget] = useState('1800000');
  const [showDefineRoleModal, setShowDefineRoleModal] = useState(false);
  const [newRoleData, setNewRoleData] = useState({ title: '', theme: 'ba', desc: '' });
  const [provisionError, setProvisionError] = useState('');
  const [overrideError, setOverrideError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hierarchyTab, setHierarchyTab] = useState('structure');
  const [activeUplinkRow, setActiveUplinkRow] = useState(0);
  const [roleStatuses, setRoleStatuses] = useState(() => {
    const saved = localStorage.getItem('systemRoles');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const adminRole = parsed.find(r => r.id === 'admin');
        if (adminRole && !adminRole.modules.includes('SALES INTELLIGENCE')) {
          adminRole.modules.push('SALES INTELLIGENCE');
          localStorage.setItem('systemRoles', JSON.stringify(parsed));
          setTimeout(() => window.dispatchEvent(new Event('systemRolesUpdated')), 0);
        }

        const hrRole = parsed.find(r => r.id === 'hr');
        if (hrRole) {
          const required = ['ADMIN: USERS', 'ADMIN: TEAMS', 'ADMIN: SYSTEM', 'ADMIN: ROLES', 'ADMIN: TERMINAL'];
          let changed = false;
          required.forEach(mod => {
            if (!hrRole.modules.includes(mod)) {
              hrRole.modules.push(mod);
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem('systemRoles', JSON.stringify(parsed));
            setTimeout(() => window.dispatchEvent(new Event('systemRolesUpdated')), 0);
          }
        }



        const tlRole = parsed.find(r => r.id === 'tl');
        if (tlRole) {
          const toRemove = ['ADMIN CONTROL', 'ADMIN: TEAMS'];
          let changed = false;
          toRemove.forEach(mod => {
            const idx = tlRole.modules.indexOf(mod);
            if (idx !== -1) {
              tlRole.modules.splice(idx, 1);
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem('systemRoles', JSON.stringify(parsed));
            setTimeout(() => window.dispatchEvent(new Event('systemRolesUpdated')), 0);
          }
        }
        return parsed;
      } catch (e) {
        return INITIAL_ROLES;
      }
    }
    return INITIAL_ROLES;
  });

  React.useEffect(() => {
    fetch('/api/roles?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setRoleStatuses(data);
          localStorage.setItem('systemRoles', JSON.stringify(data));
        }
      })
      .catch(err => console.error('Failed to fetch roles:', err));
  }, []);

  const saveRoles = (newRolesList) => {
    // Immediate state & localStorage update for instant UI feedback
    setRoleStatuses(newRolesList);
    localStorage.setItem('systemRoles', JSON.stringify(newRolesList));
    window.dispatchEvent(new Event('systemRolesUpdated'));

    fetch('/api/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRolesList)
    })
    .then(res => res.json())
    .then(result => {
      if (result && result.success) {
        console.log('✅ Roles saved to MariaDB successfully');
      }
    })
    .catch(err => console.error('Error saving roles to database:', err));
  };

  const [editRoleData, setEditRoleData] = useState(null);
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [teamToDelete, setTeamToDelete] = useState(null);
  const [showInitializeTeamModal, setShowInitializeTeamModal] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [manageTeamId, setManageTeamId] = useState(null);
  const [newTeamData, setNewTeamData] = useState({ protocolType: 'ADMIN', commander: 'Unassigned' });
  const [showEditTeamModal, setShowEditTeamModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [editTeamData, setEditTeamData] = useState({ protocolType: 'ADMIN', commander: 'Unassigned' });
  const [nodeFilter, setNodeFilter] = useState('ALL');
  const [manageSearchTerm, setManageSearchTerm] = useState('');
  const [nodeSearchTerm, setNodeSearchTerm] = useState('');
  const [authoritySearchTerm, setAuthoritySearchTerm] = useState('');
  const [authorityPage, setAuthorityPage] = useState(1);
  const [authorityRecordsPerPage, setAuthorityRecordsPerPage] = useState(10);

  useEffect(() => {
    setAuthorityPage(1);
  }, [authoritySearchTerm, activeTab]);

  const loadTeams = () => {
    fetch('/api/teams?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        const rawTeams = Array.isArray(data) ? data : [];
        const normalized = rawTeams.map(t => ({
          ...t,
          unit: t.unit || t.name || 'TEAM',
          commander: t.commander || 'Unassigned',
          assignedUsers: Array.isArray(t.assignedUsers)
            ? t.assignedUsers
            : (typeof t.assignedUsers === 'string' ? (JSON.parse(t.assignedUsers || '[]')) : [])
        }));
        setTeams(normalized);
        window.dispatchEvent(new Event('teamsUpdated'));
      })
      .catch(err => console.error('Failed to fetch teams:', err));
  };

  const handleTelephonyAction = async (action, extension) => {
    if (!extension || extension === 'N/A') {
      alert('This agent does not have a valid extension configured.');
      return;
    }
    
    let prefix = '';
    if (action === 'listen') prefix = '*222';
    else if (action === 'whisper') prefix = '*223';
    else if (action === 'barge') prefix = '*224';

    try {
      await sipService.dial(prefix + extension);
    } catch (err) {
      console.error(`Failed to ${action} on ${extension}:`, err);
      alert(`Failed to initiate ${action}. Ensure SIP is connected.`);
    }
  };

  const handleInitializeTeam = () => {
    const protocolName = newTeamData.protocolType || 'ADMIN';
    const newTeam = {
      id: `T${Date.now()}`,
      name: protocolName.toUpperCase(),
      unit: protocolName.toUpperCase(),
      commander: newTeamData.commander.toUpperCase(),
      nodes: 0,
      assignedUsers: [],
      status: 'OPERATIONAL'
    };
    
    fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTeam)
    })
    .then(res => res.json())
    .then(() => {
      loadTeams();
      setShowInitializeTeamModal(false);
      setNewTeamData({ protocolType: 'ADMIN', commander: 'Unassigned' });
    })
    .catch(err => console.error('Failed to initialize team:', err));
  };

  const handleUpdateTeam = () => {
    if (!editingTeam) return;
    const protocolName = editTeamData.protocolType || 'ADMIN';
    const updatedTeam = {
      ...editingTeam,
      name: protocolName.toUpperCase(),
      unit: protocolName.toUpperCase(),
      commander: editTeamData.commander.toUpperCase()
    };

    fetch(`/api/teams/${editingTeam.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedTeam)
    })
    .then(res => res.json())
    .then(() => {
      loadTeams();
      setShowEditTeamModal(false);
      setEditingTeam(null);
    })
    .catch(err => console.error('Failed to update team:', err));
  };

  const toggleUserAssignment = (userId) => {
    if (!manageTeamId) return;
    const team = teams.find(t => t.id === manageTeamId);
    if (!team) return;
    
    const usersArr = team.assignedUsers || [];
    const isAssigned = usersArr.includes(userId);
    
    if (isAssigned) {
      const newAssigned = usersArr.filter(id => id !== userId);
      const updatedTeam = {
        ...team,
        assignedUsers: newAssigned,
        nodes: newAssigned.length
      };

      fetch(`/api/teams/${manageTeamId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTeam)
      })
      .then(res => res.json())
      .then(() => loadTeams())
      .catch(err => console.error('Failed to update team:', err));
    } else {
      const otherTeam = teams.find(t => t.id !== manageTeamId && t.assignedUsers && t.assignedUsers.includes(userId));
      
      const updatedCurrentTeam = {
        ...team,
        assignedUsers: [...usersArr, userId],
        nodes: usersArr.length + 1
      };

      const promises = [
        fetch(`/api/teams/${manageTeamId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedCurrentTeam)
        })
      ];

      if (otherTeam) {
        const otherUpdated = {
          ...otherTeam,
          assignedUsers: otherTeam.assignedUsers.filter(id => id !== userId),
          nodes: Math.max(0, otherTeam.nodes - 1)
        };
        promises.push(
          fetch(`/api/teams/${otherTeam.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(otherUpdated)
          })
        );
      }

      Promise.all(promises)
        .then(() => loadTeams())
        .catch(err => console.error('Failed to toggle assignment:', err));
    }
  };

  const confirmDeleteTeam = (teamId) => {
    setTeamToDelete(teamId);
    setShowDeleteModal(true);
  };

  const executeDeleteTeam = () => {
    if (teamToDelete) {
      fetch(`/api/teams/${teamToDelete}`, { method: 'DELETE' })
        .then(() => {
          loadTeams();
          setShowDeleteModal(false);
          setTeamToDelete(null);
        })
        .catch(err => console.error('Failed to delete team:', err));
    }
  };

  const loadUsers = () => {
    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        const formatted = data.map(u => ({
          id: u.username ? u.username.charAt(0).toUpperCase() : 'U',
          dbId: u.id,
          name: u.username || 'UNKNOWN',
          username: u.number,
          role: u.status || 'Business Associate',
          target: (u.target !== undefined && u.target !== null && u.target !== '') ? String(u.target) : '120000',
          rawTarget: u.target,
          password: u.password_hash || u.password || '******',
          extension: u.extension || '3004',
          sipPassword: u.sip_password_hash || u.sipPassword || '',
          activeTime: '0h 0m',
          originalNumber: u.number
        })).sort((a, b) => {
          const aIsAdmin = a.role.toLowerCase().includes('admin');
          const bIsAdmin = b.role.toLowerCase().includes('admin');
          if (aIsAdmin && !bIsAdmin) return -1;
          if (!aIsAdmin && bIsAdmin) return 1;
          return 0;
        });
        setAuthorityData(formatted);
        setUsers(data);
      })
      .catch(err => console.error('Failed to fetch users:', err));
  };

  React.useEffect(() => {
    loadUsers();
    loadTeams();
    fetch('/api/roles')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setRoleStatuses(data);
        }
      })
      .catch(() => {});
  }, []);

  const handleUpdateIdentity = () => {
    setOverrideError('');
    if (!editFormData.role?.toLowerCase().startsWith('hr') && (!editFormData.extension || editFormData.extension.trim() === '')) {
      setOverrideError('SIP Extension ID is required.');
      return;
    }

    fetch('/api/users')
      .then(res => res.json())
      .then(users => {
        if (!editFormData.role?.toLowerCase().startsWith('hr') && editFormData.extension) {
          const isTaken = users.some(u => u.extension === editFormData.extension && u.number !== editFormData.originalNumber && u.id !== editFormData.dbId);
          if (isTaken) {
            setOverrideError(`Extension ${editFormData.extension} is already assigned to another user.`);
            throw new Error('Extension already taken');
          }
        }

        const targetVal = editFormData.target !== undefined && editFormData.target !== null && String(editFormData.target).trim() !== ''
          ? String(editFormData.target).replace(/,/g, '').trim()
          : '0';

        return fetch(`/api/users/${editFormData.dbId || editFormData.username}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: editFormData.name,
            number: editFormData.username,
            status: editFormData.role,
            role: editFormData.role,
            password: editFormData.password,
            extension: editFormData.extension,
            sipPassword: editFormData.sipPassword,
            target: targetVal
          })
        });
      })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          const originalUserNumber = editFormData.originalNumber;
          const newTeamId = editFormData.teamId || 'none';
          
          const oldTeam = teams.find(t => t.assignedUsers && t.assignedUsers.includes(originalUserNumber));
          const oldTeamId = oldTeam ? oldTeam.id : 'none';

          let teamUpdatePromise = Promise.resolve();

          if (oldTeamId !== newTeamId || originalUserNumber !== editFormData.username) {
            // Remove from old team
            if (oldTeam) {
              const updatedAssigned = (oldTeam.assignedUsers || []).filter(u => u !== originalUserNumber);
              const updatedOldTeam = {
                ...oldTeam,
                assignedUsers: updatedAssigned,
                nodes: updatedAssigned.length
              };
              teamUpdatePromise = fetch(`/api/teams/${oldTeam.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedOldTeam)
              });
            }

            // Add to new team
            teamUpdatePromise = teamUpdatePromise.then(() => {
              if (newTeamId && newTeamId !== 'none') {
                const newTeam = teams.find(t => t.id === newTeamId);
                if (newTeam) {
                  const cleanAssigned = (newTeam.assignedUsers || []).filter(u => u !== originalUserNumber && u !== editFormData.username);
                  const updatedNewTeam = {
                    ...newTeam,
                    assignedUsers: [...cleanAssigned, editFormData.username],
                    nodes: cleanAssigned.length + 1
                  };
                  return fetch(`/api/teams/${newTeam.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatedNewTeam)
                  });
                }
              }
              return Promise.resolve();
            });
          }

          teamUpdatePromise.then(() => {
            loadTeams();
            setShowOverrideModal(false);
            loadUsers();
          })
          .catch(err => {
            console.error('Failed to update team allocation:', err);
            setShowOverrideModal(false);
            loadUsers();
          });
        }
      })
      .catch(err => {
        console.error('Update Error:', err);
      });
  };
  const handleDeleteUser = (userRow) => {
    const userId = userRow.dbId || userRow.originalNumber || userRow.username || userRow.name;
    if (!userId) {
      alert('Unable to identify user account ID.');
      return;
    }
    const confirmDelete = window.confirm(`Are you sure you want to delete the user account for ${userRow.name || userRow.username}?`);
    if (!confirmDelete) return;

    fetch(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' })
      .then(res => {
        if (!res.ok) throw new Error('HTTP status ' + res.status);
        return res.json();
      })
      .then(result => {
        if (result && result.success) {
          alert('User account deleted successfully.');
          loadUsers();
          loadTeams();
        } else {
          throw new Error(result?.message || 'Server error');
        }
      })
      .catch(() => {
        // Fallback: fetch user list, filter target user, and POST updated array to /api/users
        fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
          .then(res => res.json())
          .then(currentUsers => {
            if (!Array.isArray(currentUsers)) throw new Error('Invalid users list');
            const targetStr = String(userId).toLowerCase();
            const updatedList = currentUsers.filter(u => 
              String(u.id).toLowerCase() !== targetStr &&
              String(u.number).toLowerCase() !== targetStr &&
              String(u.username).toLowerCase() !== targetStr
            );
            return fetch('/api/users', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updatedList)
            });
          })
          .then(res => res.json())
          .then(() => {
            alert('User account deleted successfully.');
            loadUsers();
            loadTeams();
          })
          .catch(err => {
            console.error('Delete User Fallback Error:', err);
            alert('Failed to delete user account: ' + err.message);
          });
      });
  };

  const handleAddUser = () => {
    setProvisionError('');
    if (!provisionFormData.name || provisionFormData.name.trim() === '') {
      setProvisionError('Original Name is required.');
      return;
    }
    if (!provisionFormData.username || provisionFormData.username.trim() === '') {
      setProvisionError('System Username is required.');
      return;
    }
    if (!provisionFormData.password || provisionFormData.password.trim() === '') {
      setProvisionError('Password is required.');
      return;
    }
    if (!provisionFormData.role?.toLowerCase().startsWith('hr') && (!provisionFormData.extension || provisionFormData.extension.trim() === '')) {
      setProvisionError('SIP Extension ID is required.');
      return;
    }

    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(users => {
        const usersList = Array.isArray(users) ? users : (users && typeof users === 'object' ? [users] : []);
        const extVal = provisionFormData.extension ? provisionFormData.extension.trim() : '';
        const userVal = provisionFormData.username.trim();
        const nameVal = provisionFormData.name.trim();

        if (!provisionFormData.role?.toLowerCase().startsWith('hr') && extVal) {
          const isTaken = usersList.some(u => u.extension && String(u.extension).trim() === extVal);
          if (isTaken) {
            setProvisionError(`Extension ${extVal} is already taken.`);
            throw new Error('Extension already taken');
          }
        }

        const usernameTaken = usersList.some(u => 
          (u.number && String(u.number).toLowerCase() === userVal.toLowerCase()) ||
          (u.username && String(u.username).toLowerCase() === nameVal.toLowerCase())
        );
        if (usernameTaken) {
          setProvisionError(`System Username "${userVal}" is already registered.`);
          throw new Error('Username already registered');
        }

        const targetVal = (provisionFormData.target !== undefined && provisionFormData.target !== null && String(provisionFormData.target).trim() !== '') 
          ? String(provisionFormData.target).replace(/,/g, '').trim() 
          : '120000';

        const newUserPayload = {
          id: Date.now(),
          username: nameVal,
          number: userVal,
          status: provisionFormData.role,
          role: provisionFormData.role,
          password: provisionFormData.password,
          extension: extVal,
          sipPassword: provisionFormData.sipPassword || '',
          target: targetVal,
          isOnCall: false,
          lastActive: Date.now(),
          activeTime: '0h 0m',
          activeTimeSeconds: 0,
          activeTimeHistory: {},
          profileData: {}
        };

        return fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newUserPayload)
        });
      })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          const newUserId = provisionFormData.username.trim();
          const selectedTeamId = provisionFormData.teamId;

          if (selectedTeamId && selectedTeamId !== 'none') {
            const team = teams.find(t => t.id === selectedTeamId);
            if (team) {
              const currentUsers = team.assignedUsers || [];
              if (!currentUsers.includes(newUserId)) {
                const updatedTeam = {
                  ...team,
                  assignedUsers: [...currentUsers, newUserId],
                  nodes: currentUsers.length + 1
                };

                fetch(`/api/teams/${selectedTeamId}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(updatedTeam)
                })
                .then(res => res.json())
                .then(() => {
                  loadTeams();
                })
                .catch(err => console.error("Failed to assign user to team on provision:", err));
              }
            }
          }

          setShowProvisionModal(false);
          setProvisionFormData({ name: '', username: '', password: '', extension: '', sipPassword: '', role: 'Business Associate', target: '120000', teamId: 'none' });
          loadUsers();
          alert('Associate provisioned successfully!');
        } else {
          setProvisionError(result.error || result.message || 'Failed to provision associate.');
        }
      })
      .catch(err => {
        console.error('Provisioning Error:', err);
        if (err.message !== 'Extension already taken' && err.message !== 'Username already registered') {
          setProvisionError('Provisioning failed: ' + err.message);
        }
      });
  };

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const isAdmin = currentUser && currentUser.status && currentUser.status.toUpperCase() === 'ADMIN';

  const userRole = currentUser ? (currentUser.role || currentUser.status) : null;
  const roleData = roleStatuses.find(r => {
    if (!r.title || !userRole) return false;
    const titleNorm = r.title.trim().toLowerCase();
    const idNorm = (r.id || '').trim().toLowerCase();
    const userRoleNorm = userRole.trim().toLowerCase();
    return titleNorm === userRoleNorm || 
           idNorm === userRoleNorm ||
           userRoleNorm.startsWith(titleNorm) || 
           titleNorm.startsWith(userRoleNorm);
  }) || {};
  const userModules = roleData.modules || [];

  const hasModule = (mod) => {
    if (isAdmin) return true;
    if (userModules.includes(mod)) return true;

    // Direct and alias permission mappings
    if ((mod === 'ADMIN: USERS' || mod === 'ACCOUNT DETAILS' || mod === 'ACCOUNT CREATE') && 
        (userModules.includes('ADMIN: USERS') || userModules.includes('ACCOUNT DETAILS') || userModules.includes('ACCOUNT CREATE') || userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL') || userModules.includes('ADMIN: TERMINAL'))) {
      return true;
    }
    if ((mod === 'ADMIN: ROLES' || mod === 'STATUS PROTOCOLS' || mod === 'MEMBER ACCESS') && 
        (userModules.includes('ADMIN: ROLES') || userModules.includes('STATUS PROTOCOLS') || userModules.includes('MEMBER ACCESS') || userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL'))) {
      return true;
    }
    if ((mod === 'ADMIN: TEAMS' || mod === 'CREATE TEAM') && 
        (userModules.includes('ADMIN: TEAMS') || userModules.includes('CREATE TEAM') || userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL') || userModules.includes('ADMIN: TERMINAL'))) {
      return true;
    }
    if ((mod === 'ADMIN: CRM' || mod === 'CUSTOM CRM') && 
        (userModules.includes('ADMIN: CRM') || userModules.includes('CUSTOM CRM') || userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL'))) {
      return true;
    }
    if ((mod === 'ADMIN: LEADS' || mod === 'LEADS MANAGEMENT') && 
        (userModules.includes('ADMIN: LEADS') || userModules.includes('LEADS MANAGEMENT') || userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL'))) {
      return true;
    }
    if ((mod === 'SIP TRUNK' || mod === 'CALLING EXTENSION') && 
        (userModules.includes('SETTINGS') || userModules.includes('ADMIN CONTROL') || userModules.includes('ADMIN: TERMINAL'))) {
      return true;
    }

    return false;
  };

  const allTabs = [
    { id: 'authority', label: 'ACCOUNT DETAILS', icon: <UserCheck size={16} />, module: 'ACCOUNT DETAILS' },
    { id: 'architecture', label: 'CREATE TEAM', icon: <Database size={16} />, module: 'CREATE TEAM' },
    { id: 'status', label: 'MEMBER ACCESS', icon: <Activity size={16} />, module: 'MEMBER ACCESS' },
    { id: 'node', label: 'ACCESS ACCOUNT', icon: <KeyRound size={16} />, module: 'ADMIN: TERMINAL' },
    { id: 'admin-panel', label: 'ADMIN PANEL', icon: <Shield size={16} />, module: 'STATUS PROTOCOLS' },
    { id: 'leads', label: 'LEADS MANAGEMENT', icon: <Target size={16} />, module: 'ADMIN: LEADS' },
    { id: 'custom-crm', label: 'CUSTOM CRM', icon: <Layers size={16} />, module: 'ADMIN: CRM' },
    { id: 'siptrunk', label: 'SIP TRUNK', icon: <Radio size={16} />, module: 'SIP TRUNK' },
    { id: 'calling-extension', label: 'CALLING EXTENSION', icon: <PhoneCall size={16} />, module: 'CALLING EXTENSION' }
  ];

  const tabs = allTabs.filter(t => hasModule(t.module));

  const allModules = [
    {
      id: 'authority',
      title: 'ACCOUNT DETAILS',
      description: 'Manage user credentials, SIP extensions, passwords, authority profiles, and monthly sales targets.',
      icon: <UserCheck size={32} />,
      color: '#3b82f6',
      module: 'ACCOUNT DETAILS'
    },
    {
      id: 'architecture',
      title: 'CREATE TEAM',
      description: 'Organizational unit control, squad provisioning, commander assignments, and squad allotment.',
      icon: <Database size={32} />,
      color: '#10b981',
      module: 'CREATE TEAM'
    },
    {
      id: 'status',
      title: 'MEMBER ACCESS',
      description: 'Role-based privilege matrix, module authorization, access permissions, and system protocol rules.',
      icon: <Activity size={32} />,
      color: '#8b5cf6',
      module: 'MEMBER ACCESS'
    },
    {
      id: 'node',
      title: 'ACCESS ACCOUNT',
      description: 'Active terminal nodes, live online/idle status, telephony controls (listen/whisper/barge), and node session overrides.',
      icon: <KeyRound size={32} />,
      color: '#f59e0b',
      module: 'ADMIN: TERMINAL'
    },
    {
      id: 'admin-panel',
      title: 'ADMIN PANEL',
      description: 'Status protocols, define new system roles, customize role theme colors, and manage administrative privileges.',
      icon: <Shield size={32} />,
      color: '#ec4899',
      module: 'STATUS PROTOCOLS'
    },
    {
      id: 'leads',
      title: 'LEADS MANAGEMENT',
      description: 'Data pool quotas, automated lead recycling rules, Excel/CSV batch import, and reassignment controls.',
      icon: <Target size={32} />,
      color: '#14b8a6',
      module: 'ADMIN: LEADS'
    },
    {
      id: 'custom-crm',
      title: 'CUSTOM CRM',
      description: 'White-label brand customization, company name, custom logo upload, subtitles, and security PIN protection.',
      icon: <Layers size={32} />,
      color: '#6366f1',
      module: 'ADMIN: CRM'
    },
    {
      id: 'siptrunk',
      title: 'SIP TRUNK',
      description: 'Configure PBX server trunks, carrier routing (Open Vox), trunk IP addresses, and telephony channels.',
      icon: <Radio size={32} />,
      color: '#06b6d4',
      module: 'SIP TRUNK'
    },
    {
      id: 'calling-extension',
      title: 'CALLING EXTENSION',
      description: 'Configure PBX telephony extensions, DID routing numbers, SIP passwords, and call recording.',
      icon: <PhoneCall size={32} />,
      color: '#10b981',
      module: 'CALLING EXTENSION'
    }
  ];

  // In Settings Hub, ensure all administrative cards including CREATE TEAM are always displayed
  const modules = allModules;

  // Account Details (Authority) pagination and filtering calculations
  const filteredAuthorityData = authorityData.filter(row => {
    if (!authoritySearchTerm) return true;
    const q = authoritySearchTerm.toLowerCase();
    return (
      (row.name || '').toLowerCase().includes(q) ||
      (row.username || '').toLowerCase().includes(q) ||
      (row.role || '').toLowerCase().includes(q) ||
      (row.extension || '').toLowerCase().includes(q)
    );
  });
  const authorityTotalRecords = filteredAuthorityData.length;
  const authorityStartIndex = (authorityPage - 1) * authorityRecordsPerPage;
  const authorityEndIndex = Math.min(authorityStartIndex + authorityRecordsPerPage, authorityTotalRecords);
  const currentAuthorityRecords = filteredAuthorityData.slice(authorityStartIndex, authorityEndIndex);

  return (
    <div className="w-full">
      {activeTab === 'hub' ? (
        <div className="w-full max-w-7xl mx-auto py-8 px-4 sm:px-6">
          <div className="flex items-center gap-5 mb-10 bg-[var(--bg-secondary)] p-6 rounded-2xl border border-[var(--border-color)] shadow-sm">
            <div className="bg-emerald-500/15 text-emerald-500 p-4 rounded-2xl flex items-center justify-center shrink-0">
              <Settings size={36} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wider text-[var(--text-primary)]">Settings Hub</h1>
              <p className="text-xs sm:text-sm font-medium text-slate-400 mt-1">Configure account privileges, team structures, administrative controls, and custom CRM branding.</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modules.map((mod) => (
              <div 
                key={mod.id} 
                className="group bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-emerald-500/50 rounded-2xl p-6 flex items-start gap-5 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl shadow-sm"
                onClick={() => {
                  setActiveTab(mod.id);
                  setSearchParams({ tab: mod.id });
                }}
              >
                <div 
                  className="p-3.5 rounded-2xl shrink-0 transition-transform duration-200 group-hover:scale-110" 
                  style={{ color: mod.color, backgroundColor: `${mod.color}15` }}
                >
                  {mod.icon}
                </div>
                <div className="flex flex-col">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-emerald-400 transition-colors uppercase tracking-wider">{mod.title}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{mod.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="control-terminal-container">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-4 border-b border-[var(--border-color)]">
            <div className="flex items-center gap-4">
              <button 
                type="button"
                onClick={() => {
                  setActiveTab('hub');
                  setSearchParams({});
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 font-bold text-xs uppercase tracking-wider border border-emerald-500/30 transition-all hover:-translate-x-0.5 cursor-pointer shadow-sm"
              >
                <ArrowLeft size={16} />
                <span>Back to Settings</span>
              </button>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <span>Settings</span>
                <span>/</span>
                <span className="text-[var(--text-primary)] font-black">
                  {modules.find(m => m.id === activeTab)?.title || activeTab.toUpperCase()}
                </span>
              </div>
            </div>

            {activeTab === 'authority' && (
              <div className="flex items-center gap-3">
                <div className="na-search flex items-center bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-4 py-2 min-h-[42px]">
                  <Search size={16} color="var(--text-secondary)" className="mr-2" />
                  <input 
                    type="text" 
                    placeholder="Search user..." 
                    value={authoritySearchTerm}
                    onChange={(e) => setAuthoritySearchTerm(e.target.value)}
                    className="bg-transparent border-none text-[var(--text-primary)] outline-none text-sm w-44"
                  />
                </div>
                <button className="ct-provision-btn" onClick={() => setShowProvisionModal(true)} style={{ margin: 0 }}>
                  <UserPlus size={18} /> CREATE ACCOUNT
                </button>
              </div>
            )}

            {activeTab === 'architecture' && (
              <div className="flex items-center gap-3">
                <button 
                  className="ct-provision-btn" 
                  onClick={() => setShowInitializeTeamModal(true)} 
                  style={{ margin: 0, background: '#10b981', borderColor: '#10b981', color: '#ffffff' }}
                >
                  <Plus size={18} /> CREATE TEAM
                </button>
              </div>
            )}
          </div>

      {activeTab === 'authority' ? (
        <div className="ct-table-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto', width: '100%', flex: 1 }}>
            <table className="ct-table">
              <thead>
                <tr>
                  <th>ENTITY IDENTITY</th>
                  <th>USERNAME</th>
                  <th>PERMISSION (ROLE)</th>
                  <th>MONTHLY TARGET</th>
                  <th>PASSWORD</th>
                  <th>EXTENSION</th>
                  <th>SYSTEM ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {currentAuthorityRecords.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                      No account records found.
                    </td>
                  </tr>
                ) : (
                  currentAuthorityRecords.map((row, idx) => (
                    <tr key={row.originalNumber || row.username || idx}>
                      <td>
                        <div className="ct-entity">
                          <div className="ct-avatar">{row.id}</div>
                          <span className="ct-name">{row.name}</span>
                        </div>
                      </td>
                      <td><span className="ct-username">{row.username}</span></td>
                      <td><span className="ct-role-pill">{row.role}</span></td>
                      <td><span className="ct-target">{row.target}</span></td>
                      <td><span className="ct-password-pill">{row.password}</span></td>
                      <td><span className="ct-password-pill" style={{ color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.2)', backgroundColor: 'rgba(16, 185, 129, 0.05)' }}>{row.extension || 'N/A'}</span></td>
                      <td>
                        <div className="ct-system-actions">
                          <button className="ct-action-icon" title="View Full Profile" onClick={() => navigate(`/profile?username=${row.originalNumber || row.username}`)}><Eye size={16} /></button>
                          <button className="ct-action-icon" title="Edit Profile" onClick={() => { 
                            setEditingEntity(row); 
                            const userTeamId = teams.find(t => t.assignedUsers && t.assignedUsers.includes(row.originalNumber || row.username))?.id || 'none';
                            setEditFormData({ ...row, teamId: userTeamId }); 
                            setShowOverrideModal(true); 
                          }}><Edit2 size={16} /></button>
                          <button className="ct-action-icon delete" title="Delete Account" onClick={() => handleDeleteUser(row)}><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            totalRecords={authorityTotalRecords}
            recordsPerPage={authorityRecordsPerPage}
            currentPage={authorityPage}
            onPageChange={setAuthorityPage}
            onRecordsPerPageChange={setAuthorityRecordsPerPage}
            pageSizeOptions={[10, 20, 50, 100, 1000000]}
          />
        </div>
      ) : activeTab === 'architecture' ? (
          <div style={{ padding: '0', background: 'transparent' }}>
            <div className="arch-header">
              <div className="arch-header-title">
                <h2>CREATE TEAM</h2>
                <p>ORGANIZATIONAL UNIT CONTROL & SQUAD PROVISIONING</p>
              </div>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <button className="arch-header-manage-btn" onClick={() => {
                  if (teams.length > 0) {
                    setManageTeamId(teams[0].id);
                    setShowManageModal(true);
                  } else {
                    alert('Please initialize a team first.');
                  }
                }}><Plus size={16} /> MANAGE SQUAD ALLOTMENT</button>
                <button className="arch-init-btn" onClick={() => setShowInitializeTeamModal(true)}><Plus size={16} /> CREATE TEAM</button>
              </div>
            </div>
            
            <div className="arch-stats-grid">
              <div className="arch-stat-card">
                <div className="arch-stat-info">
                  <h3>TOTAL SQUADS</h3>
                  <p>{teams.length}</p>
                </div>
                <div className="arch-stat-icon icon-squads"><Layers size={24} /></div>
              </div>
              <div className="arch-stat-card">
                <div className="arch-stat-info">
                  <h3>OPERATIONAL MEMBERS</h3>
                  <p>{users.length}</p>
                </div>
                <div className="arch-stat-icon icon-nodes"><Activity size={24} /></div>
              </div>
              <div className="arch-stat-card">
                <div className="arch-stat-info">
                  <h3>MANAGEMENT CLUSTERS</h3>
                  <p>{teams.filter(t => ['MANAGER', 'TEAM LEADER', 'ASSISTANT MANAGER'].includes((t.unit || '').toUpperCase())).length}</p>
                </div>
                <div className="arch-stat-icon icon-clusters"><Shield size={24} /></div>
              </div>
              <div className="arch-stat-card">
                <div className="arch-stat-info">
                  <h3>TOTAL MONTHLY TARGET</h3>
                  <p>INR {users.reduce((acc, u) => acc + (u.target !== undefined && u.target !== null && u.target !== '' ? Number(u.target) : 120000), 0).toLocaleString()}</p>
                </div>
                <div className="arch-stat-icon icon-targets"><Target size={24} /></div>
              </div>
            </div>

            <div className="arch-teams-grid">
              {teams.map(team => (
                <div className="arch-team-card" key={team.id}>
                  <div className="arch-team-header">
                    <div className="arch-team-icon"><Layers size={20} /></div>
                    <div className="arch-team-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={16} />
                      <Edit2 
                        size={16} 
                        className="edit-team-btn"
                        style={{ cursor: 'pointer', opacity: 0.8 }}
                        onClick={() => {
                          setEditingTeam(team);
                          setEditTeamData({ protocolType: team.name, commander: team.commander });
                          setShowEditTeamModal(true);
                        }}
                      />
                      <Trash2 
                        size={16} 
                        className="delete-team-btn"
                        onClick={() => confirmDeleteTeam(team.id)} 
                      />
                    </div>
                  </div>
                  <div className="arch-team-title">
                    <h3>{team.name}</h3>
                  </div>
                  <div className="arch-team-badges">
                    <span className="arch-badge">{team.unit}</span>
                    <span className="arch-id">ID: {team.id}</span>
                  </div>
                  <div className="arch-commander-row">
                    <div className="arch-commander-icon"><Shield size={18} /></div>
                    <div className="arch-commander-info">
                      <p>TEAM COMMANDER</p>
                      <h4>{team.commander}</h4>
                    </div>
                  </div>
                  <div className="arch-nodes-row">
                    {(() => {
                      const activeNodes = team.assignedUsers ? team.assignedUsers.filter(userId => users.some(u => u.number === userId)).length : 0;
                      return (
                        <>
                          <span>{activeNodes === 0 ? 'NO MEMBERS ASSIGNED' : `${activeNodes} DIRECT MEMBERS ASSIGNED`}</span>
                          <div className="arch-nodes-count">
                            <strong>{activeNodes} MEMBERS</strong>
                            <span>{team.status}</span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                  {(() => {
                    const scopeUsers = getTeamAllScopeUsers(team, teams, users);
                    const scopeMembers = scopeUsers.filter(u => u.username?.toLowerCase() !== team.commander?.toLowerCase());
                    const activeScopeCount = scopeMembers.length;
                    const directCount = team.assignedUsers ? team.assignedUsers.filter(userId => users.some(u => u.number === userId)).length : 0;
                    
                    const totalTarget = scopeUsers.reduce((sum, u) => sum + (u.target !== undefined && u.target !== null && u.target !== '' ? Number(u.target) : 120000), 0);
                    
                    return (
                      <>
                        {activeScopeCount > directCount && (
                          <div className="arch-nodes-row" style={{ marginTop: '4px', opacity: 0.85 }}>
                            <span>TOTAL ROLL-UP MEMBERS</span>
                            <div className="arch-nodes-count">
                              <strong>{activeScopeCount} MEMBERS</strong>
                              <span style={{ fontSize: '9px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.2)' }}>HIERARCHICAL</span>
                            </div>
                          </div>
                        )}
                        <div className="arch-nodes-row" style={{ marginTop: '8px', borderTop: '1px dashed rgba(255,255,255,0.08)', paddingTop: '8px' }}>
                          <span>MONTHLY SQUAD TARGET</span>
                          <div className="arch-nodes-count">
                            <strong style={{ color: '#10b981', fontSize: '15px' }}>INR {totalTarget.toLocaleString()}</strong>
                          </div>
                        </div>
                        
                        {scopeUsers.length > 0 && (
                          <div style={{ marginTop: '10px', fontSize: '11px', background: 'rgba(0,0,0,0.15)', padding: '8px', borderRadius: '6px', maxHeight: '110px', overflowY: 'auto' }}>
                            <div style={{ fontWeight: 'bold', color: 'var(--text-secondary)', marginBottom: '4px', textTransform: 'uppercase', fontSize: '9px', letterSpacing: '0.5px' }}>Member Target breakdown</div>
                            {scopeUsers.map(u => {
                              const isCommander = u.username?.toLowerCase() === team.commander?.toLowerCase();
                              return (
                                <div key={u.number} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                                  <span style={{ color: isCommander ? '#f59e0b' : 'var(--text-primary)', fontWeight: isCommander ? 'bold' : 'normal' }}>
                                    {u.username} {isCommander ? '(CDR)' : ''}
                                  </span>
                                  <span style={{ color: '#10b981' }}>
                                    INR {Number(u.target !== undefined && u.target !== null && u.target !== '' ? u.target : 120000).toLocaleString()}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    );
                  })()}
                  <button className="arch-manage-btn" onClick={() => {
                    setManageTeamId(team.id);
                    setShowManageModal(true);
                  }}>MANAGE SQUAD ALLOTMENT &gt;</button>
                </div>
              ))}
            </div>

            {/* ── ORG CHART HIERARCHY TREE ── */}
            {(() => {
              // Build hierarchy: find the top-level manager team
              const managerTeam = teams.find(t => (t.unit || '').toUpperCase() === 'MANAGER');
              if (!teams.length) return null;

              // Build a map: commander (lowercase) → team
              const commanderToTeam = {};
              teams.forEach(t => {
                if (t.commander && t.commander !== 'UNASSIGNED') {
                  commanderToTeam[t.commander.trim().toLowerCase()] = t;
                }
              });

              // Resolve username from number/id
              const resolveUser = (idOrName) => {
                return users.find(u =>
                  u.number === idOrName ||
                  (u.username || '').toLowerCase() === (idOrName || '').toLowerCase()
                );
              };

              // Get initials
              const initials = (name = '') => name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

              // Role color map
              const roleColor = (role = '') => {
                const r = role.toLowerCase();
                if (r.includes('manager')) return { bg: 'rgba(245,158,11,0.15)', border: '#f59e0b', text: '#f59e0b' };
                if (r.includes('leader') || r.includes('tl')) return { bg: 'rgba(59,130,246,0.15)', border: '#3b82f6', text: '#3b82f6' };
                return { bg: 'rgba(16,185,129,0.12)', border: '#10b981', text: '#10b981' };
              };

              const NodeCard = ({ user, role, isCommander }) => {
                const name = user ? user.username : (isCommander ? '' : 'Unknown');
                const statusRole = user?.status || role || 'Member';
                const color = roleColor(statusRole);
                const ini = initials(name);
                return (
                  <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    minWidth: '110px', maxWidth: '130px'
                  }}>
                    <div style={{
                      width: '52px', height: '52px', borderRadius: '50%',
                      background: color.bg, border: `2px solid ${color.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '16px', fontWeight: 'bold', color: color.text,
                      boxShadow: `0 0 12px ${color.border}33`,
                      flexShrink: 0
                    }}>{ini || '?'}</div>
                    <div style={{
                      marginTop: '6px', textAlign: 'center',
                      fontSize: '11px', fontWeight: 'bold', color: 'var(--text-primary)',
                      maxWidth: '120px', wordBreak: 'break-word', lineHeight: '1.3'
                    }}>{name}</div>
                    <div style={{
                      marginTop: '3px', fontSize: '9px', fontWeight: '600',
                      color: color.text, background: color.bg,
                      border: `1px solid ${color.border}44`,
                      borderRadius: '10px', padding: '1px 7px', letterSpacing: '0.5px',
                      textTransform: 'uppercase'
                    }}>{statusRole}</div>
                  </div>
                );
              };

              // Vertical connector line style
              const vLine = { width: '2px', background: 'var(--border-color)', margin: '0 auto' };
              const hLine = { height: '2px', background: 'var(--border-color)', flex: 1 };

              return (
                <div style={{ marginTop: '28px', padding: '28px 20px', background: 'var(--bg-secondary)', borderRadius: '14px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Network size={16} color="#f59e0b" />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--text-primary)', margin: 0 }}>ORGANIZATIONAL HIERARCHY</h3>
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: 0 }}>Live team structure chart</p>
                    </div>
                  </div>

                  <div style={{ overflowX: 'auto', paddingBottom: '8px' }}>
                    {teams.map(team => {
                      const commander = resolveUser(team.commander);
                      const directMembers = (team.assignedUsers || []).map(id => resolveUser(id)).filter(Boolean);
                      const color = roleColor(team.unit || '');

                      return (
                        <div key={team.id} style={{ marginBottom: '36px' }}>
                          {/* Team Label */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                            <div style={{ height: '1px', flex: 1, background: `${color.border}33` }} />
                            <span style={{
                              fontSize: '10px', fontWeight: '800', letterSpacing: '1.5px',
                              color: color.text, background: color.bg,
                              border: `1px solid ${color.border}55`,
                              borderRadius: '20px', padding: '3px 14px', textTransform: 'uppercase'
                            }}>{team.name} TEAM</span>
                            <div style={{ height: '1px', flex: 1, background: `${color.border}33` }} />
                          </div>

                          {/* Commander Row */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <NodeCard user={commander} role={team.unit} isCommander={true} />

                            {directMembers.length > 0 && (
                              <>
                                {/* Vertical line down from commander */}
                                <div style={{ ...vLine, height: '24px' }} />

                                {/* Horizontal connector bar */}
                                <div style={{ display: 'flex', alignItems: 'flex-start', width: '100%', justifyContent: 'center', position: 'relative' }}>
                                  {directMembers.length > 1 && (
                                    <div style={{
                                      position: 'absolute', top: 0,
                                      left: `calc(50% - ${((directMembers.length - 1) * 70)}px)`,
                                      width: `${(directMembers.length - 1) * 140}px`,
                                      height: '2px', background: 'var(--border-color)'
                                    }} />
                                  )}

                                  {/* Members */}
                                  <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                    {directMembers.map((member, i) => (
                                      <div key={member?.number || i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        <div style={{ ...vLine, height: '20px' }} />
                                        <NodeCard user={member} role={member?.status || 'Member'} />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : activeTab === 'status' ? (
          <div className="ms-container">
            {roleStatuses.map(role => (
              <div key={role.id} className={`ms-role-card card-theme-${role.theme}`}>
                <div className="ms-role-header">
                  <div className="ms-role-title-group">
                    <h3>{role.title}</h3>
                    <p className="ms-role-subtitle">{role.title}</p>
                    <p className="ms-role-desc">{role.desc}</p>
                  </div>
                  {role.id !== 'admin' && (
                    <div className="ms-role-actions">
                      <button 
                        className="ms-action-btn ms-action-edit"
                        onClick={() => setEditRoleData({ ...role, modules: [...role.modules] })}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        className="ms-action-btn ms-action-delete"
                        onClick={() => {
                          if (window.confirm(`Are you sure you want to delete the ${role.title} role?`)) {
                            const newRoles = roleStatuses.filter(r => r.id !== role.id);
                            saveRoles(newRoles);
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="ms-modules-container">
                  <h4 className="ms-modules-title">MODULE ACCESS PROTOCOL</h4>
                  <div className="ms-modules-list">
                    {role.modules.map(mod => (
                      <div key={mod} className="ms-module-pill">
                        <div className={`ms-module-dot dot-${role.theme}`}></div>
                        {mod}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === 'node' ? (
          <div>
            <div className="na-filter-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['ALL', 'ONLINE', 'IN CALL', 'IDLE', 'OFFLINE'].map(filter => (
                  <button 
                    key={filter} 
                    className={`na-filter-btn ${nodeFilter === filter ? 'active' : ''}`}
                    onClick={() => setNodeFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <div className="na-search" style={{ display: 'flex', alignItems: 'center', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 12px', height: '36px' }}>
                <Search size={16} color="var(--text-secondary)" style={{ marginRight: '8px' }} />
                <input 
                  type="text" 
                  placeholder="Search account..." 
                  value={nodeSearchTerm}
                  onChange={(e) => setNodeSearchTerm(e.target.value)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', fontSize: '13px', width: '200px' }}
                />
              </div>
            </div>
            <div className="na-grid">
              {Array.isArray(users) && users.filter(u => {
                if (!u || typeof u !== 'object') return false;
                
                if (nodeSearchTerm) {
                  const q = nodeSearchTerm.toLowerCase();
                  const usernameStr = (u.username || u.name || '').toString().toLowerCase();
                  const extensionStr = (u.extension || '').toString().toLowerCase();
                  if (!usernameStr.includes(q) && !extensionStr.includes(q)) return false;
                }
                
                const timeDiff = u.lastActive ? Date.now() - u.lastActive : Infinity;
                let computedStatus = 'OFFLINE';
                
                if (u.isOnCall && timeDiff < 300000) { // 5 mins tolerance for calls
                  computedStatus = 'IN CALL';
                } else if (timeDiff < 120000) { // 2 mins
                  computedStatus = 'ONLINE';
                } else if (timeDiff < 600000) { // 10 mins
                  computedStatus = 'IDLE';
                }
                
                // Save it on the user object temporarily for the map function below
                u._computedStatus = computedStatus;
                
                if (nodeFilter === 'ALL') return true;
                return computedStatus === nodeFilter;
              }).map((u, i) => {
                const nodeStatus = u._computedStatus;
                let statusClass = 'offline';
                if (nodeStatus === 'ONLINE') statusClass = 'online';
                if (nodeStatus === 'IN CALL') statusClass = 'on-call';
                if (nodeStatus === 'IDLE') statusClass = 'idle';
                
                const activeTime = u.activeTime || '0H 0M';
                
                const usernameStr = (u.username || u.name || 'Unknown').toString();
                const initial = usernameStr.charAt(0).toUpperCase();
                const displayName = usernameStr.toUpperCase();
                const displayRole = (u.status || 'BUSINESS ASSOCIATE').toString().toUpperCase();
                const displayExt = u.extension ? u.extension.toString() : 'N/A';
              
              return (
                <div key={u.id || i} className="na-card">
                  <div className="na-card-header">
                    <div className="na-avatar">{initial}</div>
                    <div className="na-user-info">
                      <div className="na-user-name">{displayName}</div>
                      <div className="na-user-role">{displayRole}</div>
                    </div>
                  </div>
                  
                  <div className="na-stats-list">
                    <div className="na-stat-row">
                      <span className="na-stat-label">NODE STATUS</span>
                      <span className={`na-stat-value ${statusClass}`}>{nodeStatus}</span>
                    </div>
                    <div className="na-stat-row">
                      <span className="na-stat-label">UPLINK EXTENSION</span>
                      <span className="na-stat-value">{displayExt}</span>
                    </div>
                    <div className="na-stat-row">
                      <span className="na-stat-label">TOTAL ACTIVE TIME</span>
                      <span className="na-stat-value">{activeTime.toUpperCase()}</span>
                    </div>
                  </div>

                  {nodeStatus === 'IN CALL' && (
                    <div className="na-tele-actions">
                      <button className="na-tele-btn listen" onClick={() => handleTelephonyAction('listen', u.extension)}>
                        <Volume2 size={14} /> LISTEN
                      </button>
                      <button className="na-tele-btn whisper" onClick={() => handleTelephonyAction('whisper', u.extension)}>
                        <Mic size={14} /> WHISPER
                      </button>
                      <button className="na-tele-btn barge" onClick={() => handleTelephonyAction('barge', u.extension)}>
                        <Zap size={14} /> BARGE
                      </button>
                    </div>
                  )}

                  <button 
                    className="na-access-btn"
                    onClick={() => {
                      if (window.confirm(`SECURITY OVERRIDE: Are you sure you want to access [${displayName}]'s node without credentials?`)) {
                        sessionStorage.setItem('adminSession', sessionStorage.getItem('loggedUser'));
                        sessionStorage.setItem('loggedUser', JSON.stringify(u));
                        window.location.href = '/';
                      }
                    }}
                  >
                    {'>_ ACCESS NODE SESSION'}
                  </button>
                </div>
              );
            })}
          </div>
          </div>
        ) : activeTab === 'admin-panel' ? (
          <div className="admin-panel-layout">
            <div className="ap-col-right">
              <div className="ap-card">
                <div className="ap-card-header">
                  <div className="ap-card-title">
                    <Shield size={16} /> STATUS PROTOCOLS (ROLES)
                  </div>
                  <button className="ap-define-role-btn" onClick={() => setShowDefineRoleModal(true)}>
                    <Plus size={16} /> DEFINE NEW ROLE
                  </button>
                </div>
                
                <div className="ap-roles-grid">
                  {roleStatuses.map((role, idx) => (
                    <div key={idx} className={`ap-role-card theme-${role.theme}`}>
                      <div className="ap-role-info">
                        <span className="ap-role-title">{role.title}</span>
                        <span className="ap-role-subtitle">{role.title.replace(' ', '_')}</span>
                      </div>
                      {role.id !== 'admin' && (
                        <div className="ap-role-actions">
                          <button 
                            className="ap-role-edit"
                            onClick={() => setEditRoleData({ ...role, modules: [...role.modules] })}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            className="ap-role-delete"
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to delete the ${role.title} role?`)) {
                                const newRoles = roleStatuses.filter(r => r.id !== role.id);
                                saveRoles(newRoles);
                              }
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'leads' ? (
          <div className="ct-table-card" style={{ padding: '0', background: 'transparent', border: 'none' }}>
            <SettingsLeads />
          </div>
        ) : activeTab === 'custom-crm' ? (
          <div className="ct-table-card" style={{ padding: '0', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'center' }}>
            <SettingsCRM />
          </div>
        ) : activeTab === 'siptrunk' ? (
          <div className="ct-table-card" style={{ padding: '0', background: 'transparent', border: 'none', boxShadow: 'none' }}>
            <SipTrunk />
          </div>
        ) : activeTab === 'calling-extension' ? (
          <div className="ct-table-card" style={{ padding: '0', background: 'transparent', border: 'none', boxShadow: 'none' }}>
            <CallingExtension />
          </div>
        ) : activeTab === 'status' ? (
          <div className="ms-container">
            {roleStatuses.map((role, idx) => (
              <div key={idx} className={`ms-role-card card-theme-${role.theme}`}>
                <div className="ms-role-header">
                  <div className="ms-role-title-group">
                    <h3>{role.title}</h3>
                    <p className="ms-role-subtitle">{role.title.replace(' ', '_').toUpperCase()}</p>
                    <p className="ms-role-desc">{role.desc}</p>
                  </div>
                  {role.id !== 'admin' && (
                    <div className="ms-role-actions">
                      <button className="ms-action-btn ms-action-edit" onClick={() => setEditRoleData(role)}>
                        <Edit2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="ms-modules-container">
                  <h4 className="ms-modules-title">AUTHORIZED MODULES</h4>
                  <div className="ms-modules-list">
                    {role.modules.map(mod => (
                      <div key={mod} className="ms-module-pill">
                        <div className={`ms-module-dot dot-${role.theme}`}></div>
                        {mod}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="ct-table-card">
            <div style={{ padding: '64px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <ActivitySquare size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
              <h2 style={{ fontSize: '1.2rem', letterSpacing: '2px' }}>MODULE OFFLINE</h2>
            </div>
          </div>
        )}
        </div>
      )}

      {editRoleData && (
        <div className="ea-modal-overlay">
          <div className="ea-modal">
            <div className="ea-modal-header">
              <h2>EDIT AUTHORITY NODE</h2>
              <button className="ea-close-btn" onClick={() => setEditRoleData(null)}>
                <X size={24} />
              </button>
            </div>
            
            <div className="ea-modal-body">
              <div className="ea-form-column">
                <div className="ea-form-group">
                  <label>ROLE LABEL</label>
                  <input 
                    type="text" 
                    className="ea-input" 
                    value={editRoleData.title}
                    onChange={(e) => setEditRoleData({ ...editRoleData, title: e.target.value })}
                  />
                </div>

                <div className="ea-form-group">
                  <label>COLOR MARKER</label>
                  <div className="ea-colors-grid">
                    {['ba', 'admin', 'tl', 'hr', 'mgr'].map(theme => (
                      <div 
                        key={theme}
                        className={`ea-color-btn ea-color-${theme} ${editRoleData.theme === theme ? 'active' : ''}`}
                        onClick={() => setEditRoleData({ ...editRoleData, theme })}
                      ></div>
                    ))}
                  </div>
                </div>

                <div className="ea-form-group">
                  <label>DESCRIPTION PROTOCOL</label>
                  <textarea 
                    className="ea-textarea" 
                    value={editRoleData.desc}
                    onChange={(e) => setEditRoleData({ ...editRoleData, desc: e.target.value })}
                  ></textarea>
                </div>
              </div>

              <div className="ea-matrix-column">
                <div className="ea-form-group">
                  <label>MODULE ACCOUNT DETAILS</label>
                  <div className="ea-modules-container">
                    {Object.entries(MODULE_CATEGORIES).map(([category, modules]) => (
                      <div key={category} className="ea-module-category">
                        <h4 className="ea-category-title">{category}</h4>
                        <div className="ea-modules-grid">
                          {modules.map(mod => {
                            const isActive = editRoleData.modules.includes(mod);
                            return (
                              <div 
                                key={mod}
                                className={`ea-module-pill ${isActive ? 'active' : ''}`}
                                onClick={() => {
                                  if (isActive) {
                                    setEditRoleData({
                                      ...editRoleData,
                                      modules: editRoleData.modules.filter(m => m !== mod)
                                    });
                                  } else {
                                    setEditRoleData({
                                      ...editRoleData,
                                      modules: [...editRoleData.modules, mod]
                                    });
                                  }
                                }}
                              >
                                <div className="ea-pill-icon">
                                  {isActive ? <CheckCircle2 size={16} /> : <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid var(--border-color)' }}></div>}
                                </div>
                                <span className="ea-pill-text">{mod}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="ea-modal-footer">
              <button className="ea-btn-cancel" onClick={() => setEditRoleData(null)}>CANCEL</button>
              <button className="ea-btn-commit" onClick={() => {
                const updatedRoles = roleStatuses.map(r => r.id === editRoleData.id ? editRoleData : r);
                saveRoles(updatedRoles);
                setEditRoleData(null);
                alert("Module access updated successfully!");
              }}>COMMIT UPDATES</button>
            </div>
          </div>
        </div>
      )}

      {showOverrideModal && (
        <div className="ct-modal-overlay">
          <div className="ct-modal-content">
            <div className="ct-modal-header">
              <div>
                <h2>ENTITY OVERRIDE</h2>
                <p>PROVISIONING NEW ACCESS NODE FOR SYSTEM HIERARCHY</p>
              </div>
              <button className="ct-modal-close" onClick={() => setShowOverrideModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="ct-modal-body">
              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>ORIGINAL NAME</label>
                  <input type="text" value={editFormData.name || ''} onChange={(e) => setEditFormData({...editFormData, name: e.target.value})} />
                </div>
                <div className="ct-form-group">
                  <label>SYSTEM USERNAME</label>
                  <input type="text" value={editFormData.username || ''} onChange={(e) => setEditFormData({...editFormData, username: e.target.value})} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>PASSWORD</label>
                  <div className="ct-input-icon">
                    <input type={showPassword ? "text" : "password"} value={editFormData.password || ''} onChange={(e) => setEditFormData({...editFormData, password: e.target.value})} />
                    <div 
                      className="ct-input-icon-right" 
                      style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </div>
                  </div>
                </div>
                <div className="ct-form-group">
                  <label>SIP EXTENSION ID</label>
                  <input type="text" value={editFormData.extension || ''} onChange={(e) => {
                    const val = e.target.value;
                    setEditFormData(prev => ({...prev, extension: val}));
                  }} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>PERMISSION MATRIX (ROLE)</label>
                  <select 
                    value={editFormData.role || ''} 
                    onChange={(e) => setEditFormData({...editFormData, role: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: 'rgba(0, 0, 0, 0.2)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 16px center',
                      cursor: 'pointer'
                    }}
                  >
                    {roleStatuses.map((r, i) => (
                      <option key={i} value={r.title} style={{ background: 'var(--bg-color)' }}>{r.title}</option>
                    ))}
                  </select>
                </div>
                <div className="ct-form-group">
                  <label>MONTHLY SALES TARGET (INR)</label>
                  <input type="text" value={editFormData.target || ''} onChange={(e) => setEditFormData({...editFormData, target: e.target.value})} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>ASSIGNED TEAM</label>
                  <select 
                    value={editFormData.teamId || 'none'} 
                    onChange={(e) => setEditFormData({...editFormData, teamId: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: 'rgba(0, 0, 0, 0.2)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 16px center',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="none" style={{ background: 'var(--bg-color)' }}>Standalone Node (No Team)</option>
                    {teams.map(t => (
                      <option key={t.id} value={t.id} style={{ background: 'var(--bg-color)' }}>{t.name} ({t.commander})</option>
                    ))}
                  </select>
                </div>
                <div className="ct-form-group"></div>
              </div>
              {overrideError && (
                <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '16px', fontWeight: 'bold', padding: '8px', background: 'rgba(255, 77, 77, 0.1)', borderRadius: '4px', border: '1px solid rgba(255, 77, 77, 0.2)' }}>
                  ⚠️ {overrideError}
                </div>
              )}
            </div>

            <div className="ct-modal-footer">
              <button className="ct-btn-outline" onClick={() => setShowOverrideModal(false)}>CANCEL</button>
              <button className="ct-btn-primary" onClick={handleUpdateIdentity}><Shield size={16} /> SAVE</button>
            </div>
          </div>
        </div>
      )}

      {showProvisionModal && (
        <div className="ct-modal-overlay">
          <div className="ct-modal-content">
            <div className="ct-modal-header">
              <div>
                <h2>ASSOCIATE PROTOCOL</h2>
                <p>PROVISIONING NEW ACCESS NODE FOR SYSTEM HIERARCHY</p>
              </div>
              <button className="ct-modal-close" onClick={() => setShowProvisionModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="ct-modal-body">
              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>ORIGINAL NAME</label>
                  <input type="text" placeholder="Full Legal Identity" value={provisionFormData.name} onChange={(e) => setProvisionFormData({...provisionFormData, name: e.target.value})} />
                </div>
                <div className="ct-form-group">
                  <label>SYSTEM USERNAME</label>
                  <input type="text" placeholder="Unique Identifier" value={provisionFormData.username} onChange={(e) => setProvisionFormData({...provisionFormData, username: e.target.value})} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>PASSWORD</label>
                  <div className="ct-input-icon">
                    <input type={showPassword ? "text" : "password"} placeholder="Encrypted Entry" value={provisionFormData.password} onChange={(e) => setProvisionFormData({...provisionFormData, password: e.target.value})} />
                    <div 
                      className="ct-input-icon-right" 
                      style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </div>
                  </div>
                </div>
                <div className="ct-form-group">
                  <label>SIP EXTENSION ID</label>
                  <input type="text" placeholder="10x" value={provisionFormData.extension} onChange={(e) => {
                    const val = e.target.value;
                    setProvisionFormData(prev => ({...prev, extension: val}));
                  }} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>Status</label>
                  <select 
                    value={provisionFormData.role} 
                    onChange={(e) => setProvisionFormData({...provisionFormData, role: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: 'var(--bg-color)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 16px center',
                      cursor: 'pointer'
                    }}
                  >
                    {roleStatuses.map((r, i) => (
                      <option key={i} value={r.title} style={{ background: 'var(--bg-color)' }}>{r.title}</option>
                    ))}
                  </select>
                </div>
                <div className="ct-form-group">
                  <label>MONTHLY SALES TARGET (INR)</label>
                  <input type="text" placeholder="e.g. 120000" value={provisionFormData.target} onChange={(e) => setProvisionFormData({...provisionFormData, target: e.target.value})} />
                </div>
              </div>

              <div className="ct-form-row">
                <div className="ct-form-group">
                  <label>ASSIGNED TEAM</label>
                  <select 
                    value={provisionFormData.teamId || 'none'} 
                    onChange={(e) => setProvisionFormData({...provisionFormData, teamId: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: 'var(--bg-color)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      appearance: 'none',
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 16px center',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="none" style={{ background: 'var(--bg-color)' }}>Standalone Node (No Team)</option>
                    {teams.map(t => (
                      <option key={t.id} value={t.id} style={{ background: 'var(--bg-color)' }}>{t.name} ({t.commander})</option>
                    ))}
                  </select>
                </div>
                <div className="ct-form-group"></div>
              </div>

              {provisionError && (
                <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '16px', fontWeight: 'bold', padding: '8px', background: 'rgba(255, 77, 77, 0.1)', borderRadius: '4px', border: '1px solid rgba(255, 77, 77, 0.2)' }}>
                  ⚠️ {provisionError}
                </div>
              )}
            </div>

            <div className="ct-modal-footer">
              <button className="ct-btn-outline" onClick={() => { setShowProvisionModal(false); setProvisionError(''); }}>CANCEL</button>
              <button className="ct-btn-primary" onClick={handleAddUser}><Shield size={16} /> CREATE</button>
            </div>
          </div>
        </div>
      )}
      {showDefineRoleModal && (
        <div className="dr-modal-overlay">
          <div className="dr-modal">
            <div className="dr-modal-header">
              <h2>DEFINE SYSTEM ROLE</h2>
              <button className="dr-close-btn" onClick={() => setShowDefineRoleModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="dr-modal-body">
              <div className="dr-form-group">
                <label>ROLE LABEL</label>
                <input 
                  type="text" 
                  className="dr-input" 
                  placeholder="e.g. Senior Manager"
                  value={newRoleData.title}
                  onChange={(e) => setNewRoleData({ ...newRoleData, title: e.target.value })}
                />
              </div>

              <div className="dr-form-group">
                <label>SPECTRAL SIGNATURE (COLOR)</label>
                <div className="dr-colors-list">
                  {['ba', 'admin', 'tl', 'hr', 'asst'].map(colorTheme => (
                    <button 
                      key={colorTheme}
                      className={`dr-color-btn ${newRoleData.theme === colorTheme ? 'selected' : ''}`}
                      style={{ 
                        backgroundColor: 
                          colorTheme === 'ba' ? '#3b82f6' : 
                          colorTheme === 'admin' ? '#a855f7' : 
                          colorTheme === 'tl' ? '#f59e0b' : 
                          colorTheme === 'hr' ? '#10b981' : 
                          colorTheme === 'asst' ? '#14b8a6' : '#fff'
                      }}
                      onClick={() => setNewRoleData({ ...newRoleData, theme: colorTheme })}
                    />
                  ))}
                </div>
              </div>

              <div className="dr-form-group">
                <label>PROTOCOL DESCRIPTION</label>
                <textarea 
                  className="dr-input dr-textarea" 
                  placeholder="Define role boundaries..."
                  value={newRoleData.desc}
                  onChange={(e) => setNewRoleData({ ...newRoleData, desc: e.target.value })}
                />
              </div>

              <div className="dr-modal-footer">
                <button className="dr-btn-cancel" onClick={() => setShowDefineRoleModal(false)}>
                  CANCEL
                </button>
                <button 
                  className="dr-btn-submit"
                  onClick={() => {
                    const newRole = {
                      id: newRoleData.title.toLowerCase().replace(/\s+/g, '-'),
                      title: newRoleData.title || 'NEW ROLE',
                      desc: newRoleData.desc || 'No description provided.',
                      theme: newRoleData.theme,
                      modules: []
                    };
                    const updatedRoles = [...roleStatuses, newRole];
                    saveRoles(updatedRoles);
                    setShowDefineRoleModal(false);
                    setNewRoleData({ title: '', theme: 'ba', desc: '' });
                  }}
                >
                  AUTHORIZE ROLE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="ct-modal-overlay">
          <div className="ct-modal-content" style={{ maxWidth: '400px' }}>
            <div className="ct-modal-header" style={{ borderBottom: 'none' }}>
              <div>
                <h2 style={{ color: '#ff4d4d' }}>CONFIRM DELETION</h2>
                <p>THIS ACTION CANNOT BE UNDONE</p>
              </div>
              <button className="ct-modal-close" onClick={() => setShowDeleteModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="ct-modal-body" style={{ padding: '0 24px 24px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '20px' }}>
                Are you sure you want to delete this team? All assigned membar will be unassigned.
              </p>
              <div className="ct-modal-footer" style={{ padding: '0', borderTop: 'none', justifyContent: 'flex-end', gap: '12px' }}>
                <button className="ct-btn-outline" onClick={() => setShowDeleteModal(false)}>CANCEL</button>
                <button 
                  className="ct-btn-primary" 
                  style={{ background: '#ef4444', borderColor: '#ef4444' }} 
                  onClick={executeDeleteTeam}
                >
                  <Trash2 size={16} /> CONFIRM DELETE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showManageModal && (
        <div className="hm-modal-overlay">
          <div className="sq-modal">
            <div className="sq-modal-header">
              <div className="sq-modal-title-area" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <h2>MANAGE SQUAD ALLOTMENT</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>SELECT SQUAD:</span>
                  <select 
                    value={manageTeamId || ''} 
                    onChange={(e) => setManageTeamId(e.target.value)}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: 'var(--bg-color)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px',
                      color: 'var(--text-primary)',
                      fontSize: '0.8rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    {teams.map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.commander})</option>
                    ))}
                  </select>
                </div>
              </div>
              <button className="sq-modal-close" onClick={() => { setShowManageModal(false); setManageTeamId(null); setManageSearchTerm(''); }}><X size={24} /></button>
            </div>
            <div className="sq-modal-body">
              <p className="sq-available-title">AVAILABLE BUSINESS ASSOCIATES</p>
              
              <div style={{ marginBottom: '16px', position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input 
                  type="text" 
                  placeholder="Find associate..." 
                  value={manageSearchTerm}
                  onChange={(e) => setManageSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 10px 10px 36px',
                    backgroundColor: 'var(--bg-color)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    fontFamily: 'inherit',
                    outline: 'none'
                  }}
                />
              </div>

              <div className="sq-user-grid">
                {users.filter(u => {
                  const currentTeam = teams.find(t => t.id === manageTeamId);
                  if (currentTeam && currentTeam.commander) {
                    const uIdentifier = u.username || u.number;
                    if (uIdentifier && currentTeam.commander.toUpperCase() === uIdentifier.toUpperCase()) return false;
                  }
                  return !manageSearchTerm || (u.username && u.username.toLowerCase().includes(manageSearchTerm.toLowerCase())) || (u.number && u.number.includes(manageSearchTerm)) || (u.extension && u.extension.includes(manageSearchTerm));
                }).map(u => {
                  const currentTeam = teams.find(t => t.id === manageTeamId);
                  const isAssigned = currentTeam && currentTeam.assignedUsers ? currentTeam.assignedUsers.includes(u.number) : false;
                  return (
                    <div className={`sq-user-card ${isAssigned ? 'assigned' : ''}`} key={u.number}>
                      <div className="sq-user-info">
                        <div className="sq-user-icon">{u.username ? u.username.charAt(0).toUpperCase() : 'U'}</div>
                        <div className="sq-user-details">
                          <span className="sq-user-name">{u.username || 'UNKNOWN'}</span>
                          <span className="sq-user-status">{isAssigned ? 'ASSIGNED' : 'UNASSIGNED'}</span>
                        </div>
                      </div>
                      <button 
                        className={`sq-btn ${isAssigned ? 'sq-btn-remove' : 'sq-btn-assign'}`}
                        onClick={() => toggleUserAssignment(u.number)}
                      >
                        {isAssigned ? 'REMOVE' : 'ASSIGN'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {showInitializeTeamModal && (
        <div className="ct-modal-overlay">
          <div className="ct-modal-content" style={{ maxWidth: '400px' }}>
            <div className="ct-modal-header" style={{ borderBottom: 'none', paddingBottom: '0' }}>
              <div>
                <h2>CREATE NEW TEAM</h2>
              </div>
              <button className="ct-modal-close" onClick={() => setShowInitializeTeamModal(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="ct-modal-body" style={{ padding: '24px' }}>

              <div className="ct-form-group">
                <label>STATUS PROTOCOLS (ROLES)</label>
                <select 
                  value={newTeamData.protocolType} 
                  onChange={(e) => setNewTeamData({...newTeamData, protocolType: e.target.value})}
                  className="ct-select"
                >
                  {roleStatuses.map(role => (
                    <option key={role.id} value={role.title}>{role.title}</option>
                  ))}
                </select>
              </div>

              <div className="ct-form-group">
                <label>TEAM COMMANDER (MANAGER)</label>
                <select 
                  value={newTeamData.commander} 
                  onChange={(e) => setNewTeamData({...newTeamData, commander: e.target.value})}
                  className="ct-select"
                >
                  <option value="Unassigned">Assign Commander...</option>
                  
                  <optgroup label="ADMIN">
                    <option value="Admin">System Admin</option>
                    {users.filter(u => u.status?.toLowerCase().includes('admin')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="MANAGER">
                    {users.filter(u => u.status?.toLowerCase().includes('manager')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="TEAM LEADER">
                    {users.filter(u => u.status?.toLowerCase().includes('leader')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="HR">
                    {users.filter(u => u.status?.toLowerCase().includes('hr')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="BUSINESS ASSOCIATE">
                    {users.filter(u => !u.status || (!u.status.toLowerCase().includes('admin') && !u.status.toLowerCase().includes('manager') && !u.status.toLowerCase().includes('leader') && !u.status.toLowerCase().includes('hr'))).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="ct-modal-footer" style={{ padding: '0', borderTop: 'none', gap: '12px', marginTop: '24px', display: 'flex' }}>
                <button className="ct-btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowInitializeTeamModal(false)}>CANCEL</button>
                <button 
                  className="ct-btn-primary" 
                  style={{ flex: 1, justifyContent: 'center', background: '#10b981', borderColor: '#10b981' }} 
                  onClick={handleInitializeTeam}
                >
                  CREATE TEAM
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditTeamModal && (
        <div className="ct-modal-overlay">
          <div className="ct-modal-content" style={{ maxWidth: '400px' }}>
            <div className="ct-modal-header" style={{ borderBottom: 'none', paddingBottom: '0' }}>
              <div>
                <h2>EDIT TEAM</h2>
              </div>
              <button className="ct-modal-close" onClick={() => { setShowEditTeamModal(false); setEditingTeam(null); }}>
                <X size={20} />
              </button>
            </div>
            
            <div className="ct-modal-body" style={{ padding: '24px' }}>

              <div className="ct-form-group">
                <label>STATUS PROTOCOLS (ROLES)</label>
                <select 
                  value={editTeamData.protocolType} 
                  onChange={(e) => setEditTeamData({...editTeamData, protocolType: e.target.value})}
                  className="ct-select"
                >
                  {roleStatuses.map(role => (
                    <option key={role.id} value={role.title}>{role.title}</option>
                  ))}
                </select>
              </div>

              <div className="ct-form-group">
                <label>TEAM COMMANDER (MANAGER)</label>
                <select 
                  value={editTeamData.commander} 
                  onChange={(e) => setEditTeamData({...editTeamData, commander: e.target.value})}
                  className="ct-select"
                >
                  <option value="Unassigned">Assign Commander...</option>
                  
                  <optgroup label="ADMIN">
                    <option value="Admin">System Admin</option>
                    {users.filter(u => u.status?.toLowerCase().includes('admin')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="MANAGER">
                    {users.filter(u => u.status?.toLowerCase().includes('manager')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="TEAM LEADER">
                    {users.filter(u => u.status?.toLowerCase().includes('leader')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="HR">
                    {users.filter(u => u.status?.toLowerCase().includes('hr')).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>

                  <optgroup label="BUSINESS ASSOCIATE">
                    {users.filter(u => !u.status || (!u.status.toLowerCase().includes('admin') && !u.status.toLowerCase().includes('manager') && !u.status.toLowerCase().includes('leader') && !u.status.toLowerCase().includes('hr'))).map(u => (
                      <option key={u.number} value={u.username || u.number}>{u.username || u.number}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="ct-modal-footer" style={{ padding: '0', borderTop: 'none', gap: '12px', marginTop: '24px', display: 'flex' }}>
                <button className="ct-btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { setShowEditTeamModal(false); setEditingTeam(null); }}>CANCEL</button>
                <button 
                  className="ct-btn-primary" 
                  style={{ flex: 1, justifyContent: 'center', background: '#3b82f6', borderColor: '#3b82f6' }} 
                  onClick={handleUpdateTeam}
                >
                  SAVE CHANGES
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ControlTerminal;
