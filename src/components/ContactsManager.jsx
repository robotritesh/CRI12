import React, { useState, useRef, useEffect } from 'react';
import { Mail, Phone, Edit, Trash2, Eye, UserPlus, Upload, ArrowLeft, MoreHorizontal, CreditCard, Activity, Calendar, X, CheckCircle, Download, Search, Clock, Filter, User, MapPin, FileText, Check } from 'lucide-react';
import { useNavigate, useOutletContext, useLocation } from 'react-router-dom';
import Pagination from './Pagination';
import * as XLSX from 'xlsx';
import sipService from '../services/sipService';
import '../pages/Contacts.css';

const formatTime = (timeStr) => {
  if (!timeStr) return '';
  if (timeStr.includes('AM') || timeStr.includes('PM')) return timeStr;
  const parts = String(timeStr).split(':');
  if (parts.length >= 2) {
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1].slice(0, 2);
    if (isNaN(hours)) return timeStr;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes} ${ampm}`;
  }
  return timeStr;
};

const ContactsManager = ({ title = "Contacts", filterStatus = null, showAddButton = true, customAddAction }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [selectingStatusFor, setSelectingStatusFor] = useState(null);
  const [importPool, setImportPool] = useState('FRESH');
  const [isClaiming, setIsClaiming] = useState(false);
  const [adminViewMode, setAdminViewMode] = useState('my'); // 'my' or 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState('FRESH');
  const [selectedPoolForImport, setSelectedPoolForImport] = useState('FRESH');
  const [followUpFilter, setFollowUpFilter] = useState('ALL');
  const [freeTrialFilter, setFreeTrialFilter] = useState(() => location.state?.filter || 'TODAY');
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [duplicatePopup, setDuplicatePopup] = useState(null); // { type, count, pool, total }
  const [insightFilter, setInsightFilter] = useState('UNREAD');
  
  let globalSearchTerm = '';
  let selectedManagerFilter = 'ALL';
  let managers = [];
  let globalTeams = [];
  let subordinateMap = {};
  let subordinateUsernamesMap = {};
  try {
    const context = useOutletContext();
    if (context) {
      globalSearchTerm = context.globalSearchTerm;
      selectedManagerFilter = context.selectedManagerFilter;
      managers = context.managers || [];
      globalTeams = context.globalTeams || [];
      subordinateMap = context.subordinateMap || {};
      subordinateUsernamesMap = context.subordinateUsernamesMap || {};
    }
  } catch (e) {
    // Not rendered within an Outlet, ignore
  }
  
  const fileInputRef = useRef(null);

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const loggedUser = currentUser;
  const username = currentUser ? currentUser.username : 'unknown';
  const isAdmin = currentUser && (currentUser.username === 'admin' || currentUser.username === 'Admin' || currentUser.status === 'Admin');

  const [usersMap, setUsersMap] = useState({});
  const [allUsersList, setAllUsersList] = useState([]);
  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(users => {
        setAllUsersList(users);
        const map = {};
        users.forEach(u => {
          map[u.number] = u.username;
          map[u.username] = u.username;
        });
        setUsersMap(map);
      })
      .catch(err => console.error(err));
  }, []);

  useEffect(() => {
    fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setContacts(data);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error('Failed to fetch contacts:', err);
        // CRITICAL: Do not set isLoaded(true) on error, otherwise the empty state will wipe the database!
      });

    const handleForceRefresh = () => {
      fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
        .then(res => res.json())
        .then(data => setContacts(data))
        .catch(err => console.error(err));
    };

    window.addEventListener('forceContactsRefresh', handleForceRefresh);
    return () => window.removeEventListener('forceContactsRefresh', handleForceRefresh);
  }, []);

  // Dispatch global event when contacts are updated so the GlobalSubHeader can sync
  useEffect(() => {
    if (isLoaded) {
      window.dispatchEvent(new Event('contactsUpdated'));
    }
  }, [contacts, isLoaded]);

  const handleExport = () => {
    if (!filteredContacts || filteredContacts.length === 0) {
      alert("No data to export.");
      return;
    }
    
    const dataToExport = filteredContacts.map(c => ({
      'ID': c.id,
      [title === 'Sales Order' ? 'NAME' : 'PROSPECT NAME']: c.name || '',
      [title === 'Sales Order' ? 'NUMBER' : 'MOBILE NUMBER']: c.phone || '',
      [title === 'Sales Order' ? 'AMOUNT' : 'LOCATION']: title === 'Sales Order' ? (c.amount || 0) : (c.location || ''),
      [title === 'Sales Order' ? 'EXECUTION DATE' : 'DESCRIPTION']: title === 'Sales Order' ? (c.executionDate || '') : (c.description || ''),
      'STATUS': c.status || (title === 'Leads' ? 'NEW' : ''),
      'ASSIGNED TO': c.assignedTo || 'Unassigned',
      'POOL': c.pool || ''
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    const sheetName = title ? title.substring(0, 31) : "Contacts"; // Sheet name max length 31
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const fileName = `${(title || "Contacts").replace(/\s+/g, '_')}_Export_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);
      
      const importedContacts = data.map((row, index) => {
        const lowerRow = {};
        for (let key in row) {
          const rawVal = row[key];
          // Handle numeric values (Excel stores phones as numbers — avoid scientific notation)
          if (typeof rawVal === 'number') {
            lowerRow[key.toLowerCase().trim()] = Math.round(rawVal).toString();
          } else {
            lowerRow[key.toLowerCase().trim()] = String(rawVal).trim();
          }
        }

        const name = lowerRow['name'] || lowerRow['full name'] || lowerRow['first name'] || lowerRow['customer name'] || lowerRow['client name'] || lowerRow['prospect name'] || '';
        const location = lowerRow['location'] || lowerRow['address'] || lowerRow['city'] || lowerRow['state'] || '';
        const description = lowerRow['description'] || lowerRow['notes'] || lowerRow['remarks'] || lowerRow['comment'] || lowerRow['comments'] || '';
        
        // Expanded phone column detection — covers most Excel export formats
        const rawPhone = lowerRow['mobile number'] || lowerRow['mobile no'] || lowerRow['mobile no.'] ||
          lowerRow['contact number'] || lowerRow['contact no'] || lowerRow['contact no.'] ||
          lowerRow['phone number'] || lowerRow['phone no'] || lowerRow['phone no.'] ||
          lowerRow['phone'] || lowerRow['mobile'] || lowerRow['tel'] || lowerRow['telephone'] ||
          lowerRow['number'] || lowerRow['whatsapp'] || lowerRow['whatsapp number'] ||
          lowerRow['cell'] || lowerRow['cell number'] || lowerRow['contact'] || '';

        // Clean the phone: digits only, last 10 digits
        const phoneDigits = String(rawPhone).replace(/\D/g, '');
        const phone = phoneDigits.length >= 5 ? phoneDigits.slice(-10) : '';

        return {
          id: Date.now() + index,
          name: name || '',
          location: location || '',
          description: description || '',
          phone,  // clean digits only — empty string if no valid phone found
          pool: importPool
        };
      }).filter(c => c.name || c.phone); // keep if at least name or valid phone exists

      if (importedContacts.length === 0) {
        alert("Import failed: Could not find any valid leads in the file. Please ensure your Excel file has column headers like 'Name' and 'Phone'.");
      } else {
        // Save to backend safely via append endpoint
        fetch('/api/contacts/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(importedContacts)
        })
        .then(res => res.json())
        .then(result => {
          if (result.success) {
            setContacts(prev => [...prev, ...result.added]);
            
            if (result.skipped && result.skipped.length > 0) {
              // Store skipped leads in popup — user will click Download to get the file
              const skippedRows = result.skipped.map(c => ({
                Name: c.name,
                Phone: c.phone,
                Location: c.location,
                Description: c.description,
                Pool: c.pool
              }));

              // Show popup with download option (no auto-download)
              setDuplicatePopup({ type: 'import', added: result.added.length, skipped: result.skipped.length, pool: importPool, skippedRows });
            } else {
              setDuplicatePopup({ type: 'success', added: result.added.length, pool: importPool });
            }
          }
        })
        .catch(err => {
          console.error("Import error:", err);
          alert("Failed to save imported leads to database.");
        });
      }
      
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  // Add Contact Form State
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    description: '',
    phone: '',
    activationDate: '',
    expirationDate: '',
    followUpTime: ''
  });

  // Inline Add State for Follow Up
  const [inlineAdding, setInlineAdding] = useState(false);
  const [inlineFormData, setInlineFormData] = useState({
    name: '', phone: '', location: '', status: 'FOLLOW UP', expirationDate: '', followUpTime: '', description: ''
  });

  const startInlineAdd = () => {
    setInlineFormData({ name: '', phone: '', location: '', status: 'FOLLOW UP', expirationDate: '', followUpTime: '', description: '' });
    setInlineAdding(true);
  };

  const handleInlineSave = () => {
    if (!inlineFormData.name || !inlineFormData.phone) {
      alert("Name and Number are required");
      return;
    }
    if (inlineFormData.status === 'FOLLOW UP' && !inlineFormData.expirationDate) {
      alert("Expiration Date (Follow-Up Callback Date) is required");
      return;
    }
    const newContact = {
      id: Date.now(),
      assignedTo: username,
      createdBy: username,
      followUpCreatedBy: username,
      status: inlineFormData.status,
      name: inlineFormData.name,
      phone: inlineFormData.phone,
      location: inlineFormData.location,
      expirationDate: inlineFormData.expirationDate,
      followUpTime: inlineFormData.followUpTime || '',
      time: inlineFormData.followUpTime || '',
      description: inlineFormData.description
    };
    
    fetch('/api/contacts/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([newContact])
    })
    .then(res => res.json())
    .then(result => {
        if (result.success) {
        if (result.added.length === 0) {
          setDuplicatePopup({ type: 'single' });
        } else {
          window.dispatchEvent(new Event('contactsUpdated'));
          setContacts([...contacts, ...result.added]);
          setInlineAdding(false);
        }
      }
    })
    .catch(err => console.error("Failed to add contact inline:", err));
  };

  useEffect(() => {
    if (location.state?.editContact) {
      setEditingId(location.state.editContact.id);
      setEditFormData(location.state.editContact);
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }

    if (location.state?.upgradeContact) {
      const c = location.state.upgradeContact;
      setFormData({
        ...c,
        targetStatus: location.state.targetStatus,
        followUpTime: c.followUpTime || c.time || ''
      });
      if (customAddAction) {
        customAddAction(c);
      } else {
        setShowForm(true);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, customAddAction, navigate]);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleAddContact = (e) => {
    e.preventDefault();
    
    const targetStatus = formData.targetStatus || (filterStatus ? (Array.isArray(filterStatus) ? filterStatus[0] : filterStatus) : '');
    const isFollowUp = title === 'Follow Up' || targetStatus === 'FOLLOW UP';
    const isFreeTrial = title === 'Free Trial' || targetStatus === 'FREE TRIAL';

    if (isFollowUp || isFreeTrial) {
      if (!formData.activationDate && !formData.expirationDate) {
        alert("Please select both Activation Date and Expiration Date before submitting.");
        return;
      }
      if (!formData.activationDate) {
        alert("Please select the Activation Date before submitting.");
        return;
      }
      if (!formData.expirationDate) {
        alert("Please select the Expiration Date before submitting.");
        return;
      }
    }

    if (formData.id) {
       const isFollowUp = title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP';
       const isFreeTrial = title === 'Free Trial' || formData.targetStatus === 'FREE TRIAL';
       const updatedContact = {
         ...formData,
         followUpTime: formData.followUpTime || '',
         time: formData.followUpTime || '',
         ...(isFollowUp ? { followUpCreatedBy: username } : {}),
         ...(isFreeTrial ? { trialCreatedBy: username } : {}),
         createdBy: formData.createdBy || username,
         assignedTo: formData.assignedTo || username
       };
       if (formData.targetStatus) {
         updatedContact.status = formData.targetStatus;
       } else if (isFollowUp) {
         updatedContact.status = 'FOLLOW UP';
       } else if (isFreeTrial) {
         updatedContact.status = 'FREE TRIAL';
       } else if (filterStatus) {
         updatedContact.status = Array.isArray(filterStatus) ? filterStatus[0] : filterStatus;
       }
       fetch(`/api/contacts/${formData.id}`, {
         method: 'PUT',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(updatedContact)
       })
       .then(async res => {
          const result = await res.json();
          if (!res.ok || !result.success) {
            throw new Error(result.error || 'Failed to update contact');
          }
          return result;
       })
       .then(result => {
          if (updatedContact.status === 'SALES ORDER') {
            window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `Contact upgraded to SALES ORDER`, time: Date.now(), type: 'sales_order' } }));
          }
          window.dispatchEvent(new Event('contactsUpdated'));
          setContacts(contacts.map(c => c.id === formData.id ? result.contact : c));
          setShowForm(false);
          setFormData({ name: '', location: '', description: '', phone: '', activationDate: '', expirationDate: '', followUpTime: '' });
       })
       .catch(err => {
          console.error("Failed to update contact:", err);
          alert(err.message);
       });
    } else {
      const isFollowUp = title === 'Follow Up' || targetStatus === 'FOLLOW UP';
      const isFreeTrial = title === 'Free Trial' || targetStatus === 'FREE TRIAL';
      const newContact = {
        id: Date.now(),
        assignedTo: username, // Automatically assign to the creator
        createdBy: username,
        ...(isFollowUp ? { followUpCreatedBy: username } : {}),
        ...(isFreeTrial ? { trialCreatedBy: username } : {}),
        status: filterStatus ? (Array.isArray(filterStatus) ? filterStatus[0] : filterStatus) : '', // Automatically apply the current page's filter status
        pool: originFilter || 'FRESH', // Set default pool from active filter or FRESH
        ...formData,
        followUpTime: formData.followUpTime || '',
        time: formData.followUpTime || ''
      };
      
      fetch('/api/contacts/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([newContact])
      })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          if (result.added.length === 0) {
            setDuplicatePopup({ type: 'single' });
          } else {
            if (newContact.status === 'SALES ORDER') {
              window.dispatchEvent(new CustomEvent('crm-notification', { detail: { message: `New SALES ORDER created manually`, time: Date.now(), type: 'sales_order' } }));
            }
            window.dispatchEvent(new Event('contactsUpdated'));
            setContacts([...contacts, ...result.added]);
            setShowForm(false);
            setFormData({ name: '', location: '', description: '', phone: '', activationDate: '', expirationDate: '', followUpTime: '' });
          }
        }
      })
      .catch(err => console.error("Failed to add contact:", err));
    }
  };

  const handleDelete = (id) => {
    if (window.confirm("Are you sure you want to delete this prospect?")) {
      fetch(`/api/contacts/${id}`, { method: 'DELETE' })
        .then(res => res.json())
        .then(result => {
          if (result.success || result.deletedCount > 0) {
            setContacts(prev => prev.filter(c => String(c.id) !== String(id)));
          } else {
            alert("Error deleting contact: " + (result.error || "Not found"));
          }
        })
        .catch(err => {
          console.error("Failed to delete contact:", err);
          alert("Failed to delete contact due to network error.");
        });
    }
    setActiveDropdown(null);
  };

  const handleEditClick = (contact) => {
    setEditingId(contact.id);
    setEditFormData({
      ...contact,
      followUpTime: contact.followUpTime || contact.time || ''
    });
    setActiveDropdown(null);
  };

  const handleSaveEdit = () => {
    const now = new Date().toISOString();
    const updater = loggedUser?.name || loggedUser?.username || 'System';
    const payload = {
      ...editFormData,
      followUpTime: editFormData.followUpTime || editFormData.time || '',
      time: editFormData.followUpTime || editFormData.time || '',
      updatedAt: now,
      statusUpdatedBy: updater
    };
    // Save to backend first
    fetch(`/api/contacts/${editingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update contact');
      }
      return data;
    })
    .then(result => {
      const updatedContacts = contacts.map(c => c.id === editingId ? { ...c, ...payload } : c);
      setContacts(updatedContacts);
      setEditingId(null);
      window.dispatchEvent(new Event('contactsUpdated'));
    })
    .catch(err => {
      console.error('Failed to update contact:', err);
      alert(err.message);
    });
  };

  const handleStatusChange = (id, newStatus) => {
    const contact = contacts.find(c => String(c.id) === String(id));
    const now = new Date().toISOString();
    const todayDate = now.split('T')[0];
    const nextWeekDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const updater = currentUser?.name || currentUser?.username || loggedUser?.name || loggedUser?.username || username || 'System';

    const patch = {
      status: newStatus,
      updatedAt: now,
      statusUpdatedBy: updater
    };

    if (newStatus === 'FREE TRIAL') {
      patch.executionDate = contact?.executionDate || todayDate;
      patch.expirationDate = contact?.expirationDate || nextWeekDate;
      patch.trialCreatedBy = contact?.trialCreatedBy || updater;
    } else if (newStatus === 'FOLLOW UP') {
      patch.followUpDate = contact?.followUpDate || todayDate;
      patch.followUpCreatedBy = contact?.followUpCreatedBy || updater;
    }

    const updatedContacts = contacts.map(c => String(c.id) === String(id) ? { ...c, ...patch } : c);
    setContacts(updatedContacts);
    
    fetch(`/api/contacts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    })
    .then(res => res.json())
    .then(() => {
      window.dispatchEvent(new Event('contactsUpdated'));
    })
    .catch(err => console.error('Failed to update status:', err));
    
    setActiveDropdown(null);
    setSelectingStatusFor(null);
  };

  const handleDialContact = async (contact) => {
    try {
      // Test mic
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach(track => track.stop());
      
      // Dial using global SIP service. CallWidget will automatically pop up!
      await sipService.dial(contact.phone, contact.id);
    } catch (err) {
      console.error("Mic or Dial error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
        alert("CRITICAL ERROR: Microphone access is blocked! Please allow it in your browser settings.");
      } else {
        alert("Failed to place call. Ensure SIP is registered.");
      }
    }
  };

  const handleClaim = (count) => {
    const activeLeads = myContacts.filter(c => c.status === 'NEW' || c.status === 'UNREAD' || !c.status);
    if (activeLeads.length > 0) {
      alert(`You still have ${activeLeads.length} unread leads! You must change their status before claiming a new batch.`);
      return;
    }

    fetch('/api/contacts/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, count, pool: originFilter })
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        alert(`Successfully claimed ${data.claimed} leads from ${originFilter}.`);
        window.dispatchEvent(new Event('forceContactsRefresh'));
      } else {
        alert('Failed to claim leads: ' + data.message);
      }
    })
    .catch(err => console.error('Error claiming leads:', err));
  };

  const mySubordinateIds = username ? (subordinateMap[username] || []) : [];
  const mySubordinateUsernames = username ? (subordinateUsernamesMap[username] || []) : [];

  const role = currentUser?.status?.toUpperCase() || '';
  const isSupervisor = isAdmin || role === 'TEAM LEADER' || role === 'MANAGER' || role === 'ASSISTANT MANAGER' || role === 'JR. ASSISTANT MANAGER';

  // Only admin or the allocated user can edit a lead
  const canEdit = (contact) => {
    if (isAdmin) return true;
    if (!contact.assignedTo) return true; // unassigned — creator can edit
    return contact.assignedTo.trim().toUpperCase() === username.trim().toUpperCase();
  };

  let myContacts = contacts;

  if (isAdmin) {
    if (selectedManagerFilter && selectedManagerFilter !== 'ALL') {
      const subUsernames = (subordinateUsernamesMap[selectedManagerFilter] || []).map(u => u.trim().toUpperCase());
      const managerNorm = selectedManagerFilter.trim().toUpperCase();
      myContacts = contacts.filter(c => {
        const assignedNorm = (c.assignedTo || '').trim().toUpperCase();
        return assignedNorm === managerNorm || subUsernames.includes(assignedNorm);
      });
    }
  } else if (isSupervisor) {
    const mySubUsernamesNorm = mySubordinateUsernames.map(u => u.trim().toUpperCase());
    const usernameNorm = username.trim().toUpperCase();
    
    if (selectedManagerFilter && selectedManagerFilter !== 'ALL') {
      myContacts = contacts.filter(c => {
        const assignedNorm = (c.assignedTo || '').trim().toUpperCase();
        return assignedNorm === selectedManagerFilter.trim().toUpperCase();
      });
    } else {
      myContacts = contacts.filter(c => {
        const assignedNorm = (c.assignedTo || '').trim().toUpperCase();
        return assignedNorm === usernameNorm || mySubUsernamesNorm.includes(assignedNorm);
      });
    }
  } else {
    myContacts = contacts.filter(c => {
      const assignedNorm = (c.assignedTo || '').trim().toUpperCase();
      return assignedNorm === username.trim().toUpperCase();
    });
  }

  const getExpDateYMD = (contact) => {
    const d = contact.expirationDate || contact.followUpDate || contact.executionDate;
    if (!d) return null;
    const str = String(d).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const parts = str.split(/[\/\-]/);
    if (parts.length === 3 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    const dt = new Date(str);
    if (!isNaN(dt.getTime())) {
      const offset = dt.getTimezoneOffset() * 60000;
      return new Date(dt.getTime() - offset).toISOString().split('T')[0];
    }
    return str;
  };

  const actionedStatuses = [
    'INTERESTED', 'ACCOUNT OPEN', 'SALES ORDER', 'NOT INTERESTED',
    'NPC', 'CALL BACK', 'BUSY TONE', 'SWITCH OFF', 'NOT REACHABLE', 'DND',
    'CALL CUT', 'VOICE MAIL', 'FREE TRIAL', 'CONVERTED'
  ];

  let filteredContacts = myContacts.filter(c => {
    if (title === 'Follow Up') {
      const today = new Date();
      const tzOffset = today.getTimezoneOffset() * 60000;
      const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
      const expYMD = getExpDateYMD(c);

      if (followUpFilter === 'TODAY\'S DUE') {
        // Due exactly today
        return (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && expYMD === todayStr;
      } else if (followUpFilter === 'PENDING') {
        // Scheduled for a future date (after today)
        return (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && expYMD && expYMD > todayStr;
      } else if (followUpFilter === 'OVERDUE') {
        // Expired (date passed before today)
        return (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && expYMD && expYMD < todayStr;
      } else if (followUpFilter === 'COMPLETED') {
        // Had a follow-up date AND was actioned to a real outcome status
        return (c.expirationDate || c.followUpDate) && actionedStatuses.includes((c.status || '').toUpperCase());
      } else {
        // 'ALL' — show all active follow-up related records
        return c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED';
      }
    } else if (title === 'Free Trial') {
      const today = new Date();
      const tzOffset = today.getTimezoneOffset() * 60000;
      const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
      const tomorrowStr = new Date(tomorrow - tzOffset).toISOString().split('T')[0];

      const stat = (c.status || '').toUpperCase();

      if (freeTrialFilter === 'TODAY' || freeTrialFilter === 'TODAY FREE TRIAL') {
        if (stat !== 'FREE TRIAL' && stat !== 'FREE TRIAL EXPIRED') return false;
        const expYMD = getExpDateYMD(c);
        const execDate = (c.executionDate || c.activationDate || c.trialDate || '').trim().split('T')[0];
        const createdDate = c.createdAt ? new Date(c.createdAt).toISOString().split('T')[0] : '';
        const updatedDate = c.updatedAt ? new Date(c.updatedAt).toISOString().split('T')[0] : '';
        return execDate === todayStr || expYMD === todayStr || createdDate === todayStr || (stat === 'FREE TRIAL' && updatedDate === todayStr);
      } else if (freeTrialFilter === 'ACTIVE') {
        // Active free trials: status is FREE TRIAL AND (no expiry date set yet OR expiry is today/future)
        return stat === 'FREE TRIAL' && (!c.expirationDate || c.expirationDate >= todayStr);
      } else if (freeTrialFilter === 'EXPIRING') {
        // Expiring within 24h: status still FREE TRIAL, expiry is today or tomorrow only
        return stat === 'FREE TRIAL' &&
          (c.expirationDate === todayStr || c.expirationDate === tomorrowStr);
      } else if (freeTrialFilter === 'CLOSED CONVERSION') {
        // Converted trials: had a free trial (activationDate set or pool is FREE TRIAL) AND moved to a conversion status
        const conversionStatuses = ['SALES ORDER', 'ACCOUNT OPEN', 'CONVERTED', 'FREE TRIAL EXPIRED'];
        return (c.activationDate || c.pool === 'FREE TRIAL' || stat === 'FREE TRIAL EXPIRED') && conversionStatuses.includes(stat);
      } else if (freeTrialFilter === 'ALL') {
        return stat === 'FREE TRIAL' || stat === 'FREE TRIAL EXPIRED' || c.pool === 'FREE TRIAL';
      }
    } else {
      if (filterStatus) {
        if (Array.isArray(filterStatus)) {
          if (!filterStatus.includes(c.status)) return false;
        } else {
          if (c.status !== filterStatus) return false;
        }
      } else {
        const stat = c.status ? String(c.status).toUpperCase() : '';
        const isUnread = !stat || stat.trim() === '' || stat === 'NEW' || stat === 'UNREAD';
        const isRead = stat && stat.trim() !== '' && stat !== 'NEW' && stat !== 'UNREAD';
        
        if (insightFilter === 'UNREAD' && !isUnread) return false;
        if (insightFilter === 'READ' && !isRead) return false;
        if (insightFilter === 'CONVERTED' && stat !== 'CONVERTED') return false;
        if (insightFilter === 'DISPOSED' && stat !== 'DISPOSED') return false;
      }
    }
    
    // Combine local search and global search
    const effectiveSearchQuery = searchQuery || globalSearchTerm || '';
    
    if (effectiveSearchQuery) {
      const q = effectiveSearchQuery.toLowerCase();
      const matchesSearch = 
        (c.name && c.name.toLowerCase().includes(q)) || 
        (c.phone && c.phone.toLowerCase().includes(q)) || 
        (c.location && c.location.toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }
    if (title === 'Leads' && originFilter) {
      if (c.pool !== originFilter) return false;
    }
    return true;
  });

  const totalCount = filteredContacts.length;
  
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredContacts.slice(indexOfFirstRecord, indexOfLastRecord);

  // Since we don't have UNREAD/READ/CONVERTED/DISPOSED distinct from the actual status mapping in the db yet,
  // Use actual exact statuses for the insight cards rather than demo mappings
  const baseInsightContacts = (title === 'Leads' && originFilter) 
    ? myContacts.filter(c => c.pool === originFilter) 
    : myContacts;

  const insightCounts = {
    unread: baseInsightContacts.filter(c => {
      const stat = c.status ? String(c.status) : '';
      return !stat || stat.trim() === '' || stat.toUpperCase() === 'NEW' || stat.toUpperCase() === 'UNREAD';
    }).length,
    read: baseInsightContacts.filter(c => {
      const stat = c.status ? String(c.status) : '';
      return stat && stat.trim() !== '' && stat.toUpperCase() !== 'NEW' && stat.toUpperCase() !== 'UNREAD';
    }).length,
    converted: baseInsightContacts.filter(c => c.status === 'CONVERTED').length,
    disposed: baseInsightContacts.filter(c => c.status === 'DISPOSED').length
  };

  const getFollowUpCounts = () => {
    const today = new Date();
    const tzOffset = today.getTimezoneOffset() * 60000;
    const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];

    return {
      todaysDue: myContacts.filter(c => (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && getExpDateYMD(c) === todayStr).length,
      pending: myContacts.filter(c => (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && getExpDateYMD(c) && getExpDateYMD(c) > todayStr).length,
      overdue: myContacts.filter(c => (c.status === 'FOLLOW UP' || c.status === 'FOLLOW UP EXPIRED') && getExpDateYMD(c) && getExpDateYMD(c) < todayStr).length,
      completed: myContacts.filter(c => (c.expirationDate || c.followUpDate) && actionedStatuses.includes((c.status || '').toUpperCase())).length
    };
  };

  const followUpCounts = getFollowUpCounts();

  const getFreeTrialCounts = () => {
    const today = new Date();
    const tzOffset = today.getTimezoneOffset() * 60000;
    const todayStr = new Date(today - tzOffset).toISOString().split('T')[0];
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowStr = new Date(tomorrow - tzOffset).toISOString().split('T')[0];

    const conversionStatuses = ['SALES ORDER', 'ACCOUNT OPEN', 'CONVERTED', 'FREE TRIAL EXPIRED'];

    const isTodayTrial = (c) => {
      const stat = (c.status || '').toUpperCase();
      if (stat !== 'FREE TRIAL' && stat !== 'FREE TRIAL EXPIRED') return false;
      const expYMD = getExpDateYMD(c);
      const execDate = (c.executionDate || c.activationDate || c.trialDate || '').trim().split('T')[0];
      const createdDate = c.createdAt ? new Date(c.createdAt).toISOString().split('T')[0] : '';
      const updatedDate = c.updatedAt ? new Date(c.updatedAt).toISOString().split('T')[0] : '';
      return execDate === todayStr || expYMD === todayStr || createdDate === todayStr || (stat === 'FREE TRIAL' && updatedDate === todayStr);
    };

    return {
      today: myContacts.filter(isTodayTrial).length,
      // Active: FREE TRIAL status with expiry on or after today (or not yet set)
      activeNodes: myContacts.filter(c => {
        const stat = (c.status || '').toUpperCase();
        return stat === 'FREE TRIAL' && (!c.expirationDate || c.expirationDate >= todayStr);
      }).length,
      // Expiring: FREE TRIAL expiring today or tomorrow only
      expiring: myContacts.filter(c => {
        const stat = (c.status || '').toUpperCase();
        return stat === 'FREE TRIAL' &&
          (c.expirationDate === todayStr || c.expirationDate === tomorrowStr);
      }).length,
      // Closed: originated from a free trial AND moved to a conversion status
      closed: myContacts.filter(c => {
        const stat = (c.status || '').toUpperCase();
        return (c.activationDate || c.pool === 'FREE TRIAL' || stat === 'FREE TRIAL EXPIRED') && conversionStatuses.includes(stat);
      }).length
    };
  };

  const freeTrialCounts = getFreeTrialCounts();

  const unassignedContacts = contacts.filter(c => !c.assignedTo || c.assignedTo === 'Unassigned' || c.assignedTo.trim() === '');
  const getPoolCount = (poolName) => unassignedContacts.filter(c => c.pool === poolName).length;

  const handleClaimLeadsCustom = async (poolName) => {
    if (isClaiming) return;
    
    // Frontend restriction check: ensure unread leads are completed
    const activeLeads = contacts.filter(c => {
      const assigned = (c.assignedTo || '').trim().toUpperCase();
      const me = (username || '').trim().toUpperCase();
      if (assigned !== me) return false;
      const stat = c.status ? String(c.status).toUpperCase() : '';
      return !stat || stat.trim() === '' || stat === 'NEW' || stat === 'UNREAD';
    });
    if (activeLeads.length > 0) {
      alert(`You still have ${activeLeads.length} unread leads! You must change their status before claiming a new batch.`);
      return;
    }

    setIsClaiming(true);
    try {
      const res = await fetch('/api/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ poolName, username })
      });
      const result = await res.json();

      if (!result.success) {
        alert(result.message);
        return;
      }

      const updatedRes = await fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' });
      const freshContacts = await updatedRes.json();
      setContacts(freshContacts);
      setInsightFilter('UNREAD');
      
      setTimeout(() => {
        alert(result.message || `Successfully claimed ${result.claimed.length} leads from ${poolName}!`);
      }, 50);
    } catch (err) {
      console.error('Failed to claim leads:', err);
      alert('Error connecting to the database. Please check your connection and try again.');
    } finally {
      setIsClaiming(false);
    }
  };

  const handlePoolClick = async (poolName) => {
    setOriginFilter(poolName);
    setCurrentPage(1);

    // Admins only filter view, they do not auto-claim leads
    if (isAdmin) return;

    // Check user's unread leads
    const activeUnread = contacts.filter(c => {
      const assigned = (c.assignedTo || '').trim().toUpperCase();
      const me = (username || '').trim().toUpperCase();
      if (assigned !== me) return false;
      const stat = c.status ? String(c.status).toUpperCase() : '';
      return !stat || stat.trim() === '' || stat === 'NEW' || stat === 'UNREAD';
    });

    const isUnreadComplete = activeUnread.length === 0;
    const availableInPool = getPoolCount(poolName);

    if (isUnreadComplete) {
      if (availableInPool > 0) {
        // Unread is complete & data exists in pool: fetch next unread batch!
        await handleClaimLeadsCustom(poolName);
      } else if (originFilter === poolName) {
        alert(`No unassigned leads available in ${poolName} pool.`);
      }
    } else {
      if (originFilter === poolName) {
        alert(`You still have ${activeUnread.length} unread leads! You must change their status before claiming a new batch.`);
      }
    }
  };

  const assignableUsers = allUsersList.filter(u => {
    const role = (u.status || u.role || '').toUpperCase().trim();
    return role !== 'HR' && role !== 'HR MANAGER';
  });

  return (
    <div className="contacts-page">
      {title === 'Leads' ? (
        <>
          <div className="lead-terminal-header">
            <div className="terminal-title-area">
              <h1>LEAD TERMINAL</h1>
              <div className="terminal-subtitle">STRATEGIC COMMUNICATION NODE & DATA INGESTION MATRIX</div>
            </div>
            
            {isAdmin && (
              <div className="admin-header-actions" style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <button 
                  onClick={() => customAddAction ? customAddAction() : setShowForm(true)} 
                  style={{ background: '#13b782', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', fontSize: '13px', display: 'flex', alignItems: 'center', cursor: 'pointer', textTransform: 'uppercase' }}
                >
                  <UserPlus size={16} style={{ marginRight: '8px' }} /> {title === 'Follow Up' ? 'SCHEDULE FOLLOW-UP' : `ADD ${title === 'Leads' ? 'LEAD' : title.toUpperCase()}`}
                </button>
                

                <button 
                  onClick={handleExport}
                  style={{ background: 'var(--bg-secondary)', color: '#3b82f6', border: '1px solid var(--border-color)', padding: '0 16px', height: '38px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', display: 'flex', alignItems: 'center', cursor: 'pointer', textTransform: 'uppercase' }}
                >
                  <Download size={14} style={{ marginRight: '8px' }} /> EXPORT
                </button>
              </div>
            )}
          </div>

          <div className="terminal-insights">
            <div className="terminal-insight-card blue" onClick={() => setInsightFilter(prev => prev === 'UNREAD' ? 'ALL' : 'UNREAD')} style={{ cursor: 'pointer', opacity: insightFilter === 'ALL' || insightFilter === 'UNREAD' ? 1 : 0.4, border: insightFilter === 'UNREAD' ? '1px solid #3b82f6' : '' }}>
              <div className="insight-label">UNREAD</div>
              <div className="insight-value">{insightCounts.unread}</div>
            </div>
            <div className="terminal-insight-card orange" onClick={() => setInsightFilter(prev => prev === 'READ' ? 'ALL' : 'READ')} style={{ cursor: 'pointer', opacity: insightFilter === 'ALL' || insightFilter === 'READ' ? 1 : 0.4, border: insightFilter === 'READ' ? '1px solid #f59e0b' : '' }}>
              <div className="insight-label">READ</div>
              <div className="insight-value">{insightCounts.read}</div>
            </div>
            <div className="terminal-insight-card green" onClick={() => setInsightFilter(prev => prev === 'CONVERTED' ? 'ALL' : 'CONVERTED')} style={{ cursor: 'pointer', opacity: insightFilter === 'ALL' || insightFilter === 'CONVERTED' ? 1 : 0.4, border: insightFilter === 'CONVERTED' ? '1px solid #10b981' : '' }}>
              <div className="insight-label">CONVERTED</div>
              <div className="insight-value">{insightCounts.converted}</div>
            </div>
            <div className="terminal-insight-card white" onClick={() => setInsightFilter(prev => prev === 'DISPOSED' ? 'ALL' : 'DISPOSED')} style={{ cursor: 'pointer', opacity: insightFilter === 'ALL' || insightFilter === 'DISPOSED' ? 1 : 0.4, border: insightFilter === 'DISPOSED' ? '1px solid #cbd5e1' : '' }}>
              <div className="insight-label">DISPOSED</div>
              <div className="insight-value">{insightCounts.disposed}</div>
            </div>
          </div>

          <div className="pool-tabs-container" style={{ opacity: isClaiming ? 0.7 : 1, pointerEvents: isClaiming ? 'none' : 'auto' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <div className={`pool-tab green ${originFilter === 'FRESH' ? 'active' : ''}`} onClick={() => handlePoolClick('FRESH')} title={`${getPoolCount('FRESH')} Available Leads`}>FRESH</div>
              <div className={`pool-tab orange ${originFilter === 'NINJA' ? 'active' : ''}`} onClick={() => handlePoolClick('NINJA')} title={`${getPoolCount('NINJA')} Available Leads`}>NINJA</div>
              <div className={`pool-tab pink ${originFilter === 'DIGITAL' ? 'active' : ''}`} onClick={() => handlePoolClick('DIGITAL')} title={`${getPoolCount('DIGITAL')} Available Leads`}>DIGITAL</div>
              <div className={`pool-tab purple ${originFilter === 'PRIME' ? 'active' : ''}`} onClick={() => handlePoolClick('PRIME')} title={`${getPoolCount('PRIME')} Available Leads`}>PRIME</div>
              <div className={`pool-tab blue ${originFilter === 'POTENTIAL' ? 'active' : ''}`} onClick={() => handlePoolClick('POTENTIAL')} title={`${getPoolCount('POTENTIAL')} Available Leads`}>POTENTIAL</div>
            </div>
          </div>

          <div className="search-filter-row">
            <div className="terminal-search">
              <Search size={18} color="rgba(255,255,255,0.4)" />
              <input 
                type="text" 
                placeholder="Search identity nodes (Name, Number, Location)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          
          {/* Legacy actions tucked away */}
          {!showForm && showAddButton && !isAdmin && title !== 'Leads' && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '24px', justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={() => customAddAction ? customAddAction() : setShowForm(true)} style={{ display: 'flex', alignItems: 'center' }}>
                  <UserPlus size={16} style={{ marginRight: '8px' }} /> {title === 'Follow Up' ? 'SCHEDULE FOLLOW-UP' : `ADD ${title === 'Leads' ? 'LEAD' : title.toUpperCase()}`}
                </button>
            </div>
          )}
        </>
      ) : title === 'Follow Up' ? (
        <>
          <div className="lead-terminal-header">
            <div className="terminal-title-area">
              <h1>FOLLOW UP</h1>
              <div className="terminal-subtitle">SCHEDULED CALLBACK TERMINAL FOR LEAD RETENTION</div>
            </div>
            
            <div className="claim-btn-group" style={{ background: 'transparent', border: 'none', padding: 0 }}>
              {isAdmin && (
                <button onClick={handleExport} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '50px', border: '1px solid var(--border-color)', background: 'transparent', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', marginRight: '16px', cursor: 'pointer' }}>
                  <Download size={14} /> EXPORT DATA
                </button>
              )}
              <button className="claim-btn green-pill" onClick={() => customAddAction ? customAddAction() : setShowForm(true)}>
                + SCHEDULE FOLLOW-UP
              </button>
            </div>
          </div>

          <div className="terminal-insights">
            <div 
              className={`terminal-insight-card orange ${followUpFilter === 'TODAY\'S DUE' ? 'active' : ''}`}
              onClick={() => setFollowUpFilter('TODAY\'S DUE')}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: followUpFilter === 'TODAY\'S DUE' ? '1.5px solid #f97316' : undefined }}
              title="Click to view Today's Due follow-ups"
            >
              <div className="insight-label">TODAY'S DUE</div>
              <div className="insight-value">{followUpCounts.todaysDue}</div>
            </div>
            <div 
              className={`terminal-insight-card blue ${followUpFilter === 'PENDING' ? 'active' : ''}`}
              onClick={() => setFollowUpFilter('PENDING')}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: followUpFilter === 'PENDING' ? '1.5px solid #3b82f6' : undefined }}
              title="Click to view Pending future follow-ups"
            >
              <div className="insight-label">PENDING</div>
              <div className="insight-value">{followUpCounts.pending}</div>
            </div>
            <div 
              className={`terminal-insight-card red ${followUpFilter === 'OVERDUE' ? 'active' : ''}`}
              onClick={() => setFollowUpFilter('OVERDUE')}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: followUpFilter === 'OVERDUE' ? '1.5px solid #ef4444' : undefined }}
              title="Click to view Overdue follow-ups"
            >
              <div className="insight-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ef4444' }}></span> OVERDUE
              </div>
              <div className="insight-value">{followUpCounts.overdue}</div>
            </div>
            <div 
              className={`terminal-insight-card green ${followUpFilter === 'COMPLETED' ? 'active' : ''}`}
              onClick={() => setFollowUpFilter('COMPLETED')}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: followUpFilter === 'COMPLETED' ? '1.5px solid #10b981' : undefined }}
              title="Click to view Completed follow-ups"
            >
              <div className="insight-label">COMPLETED</div>
              <div className="insight-value">{followUpCounts.completed}</div>
            </div>
          </div>

          <div className="followup-filter-container">
            <div className={`followup-filter-tab ${followUpFilter === 'ALL' ? 'active' : ''}`} onClick={() => setFollowUpFilter('ALL')}>ALL</div>
            <div className={`followup-filter-tab ${followUpFilter === 'TODAY\'S DUE' ? 'active' : ''}`} onClick={() => setFollowUpFilter('TODAY\'S DUE')}>TODAY'S DUE</div>
            <div className={`followup-filter-tab ${followUpFilter === 'PENDING' ? 'active' : ''}`} onClick={() => setFollowUpFilter('PENDING')}>PENDING</div>
            <div className={`followup-filter-tab ${followUpFilter === 'OVERDUE' ? 'active' : ''}`} onClick={() => setFollowUpFilter('OVERDUE')}>OVERDUE</div>
            <div className={`followup-filter-tab ${followUpFilter === 'COMPLETED' ? 'active' : ''}`} onClick={() => setFollowUpFilter('COMPLETED')}>COMPLETED</div>
          </div>
        </>
      ) : title === 'Free Trial' ? (
        <>
          <div className="lead-terminal-header">
            <div className="terminal-title-area">
              <h1>FREE TRIAL</h1>
              <div className="terminal-subtitle">LIVE MONITORING FOR ACTIVE TRIAL SESSIONS AND CONVERSIONS</div>
            </div>
            
            <div className="claim-btn-group" style={{ background: 'transparent', border: 'none', padding: 0 }}>
              {isAdmin && (
                <button onClick={handleExport} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '50px', border: '1px solid var(--border-color)', background: 'transparent', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', marginRight: '16px', cursor: 'pointer' }}>
                  <Download size={14} /> EXPORT DATA
                </button>
              )}
              <button className="claim-btn green-pill" onClick={() => customAddAction ? customAddAction() : setShowForm(true)}>
                + INITIALIZE TRIAL
              </button>
            </div>
          </div>

          <div className="freetrial-insights">
            <div 
              className={`freetrial-insight-card ${freeTrialFilter === 'TODAY' ? 'active' : ''}`}
              onClick={() => { setFreeTrialFilter('TODAY'); setCurrentPage(1); }}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: freeTrialFilter === 'TODAY' ? '1.5px solid #10b981' : undefined }}
              title="Click to view Today's Free Trials"
            >
              <div className="icon-container">
                <Calendar size={24} color="#10b981" />
              </div>
              <div>
                <div className="value">{freeTrialCounts.today}</div>
                <div className="label">TODAY FREE TRIAL</div>
              </div>
            </div>

            <div 
              className={`freetrial-insight-card ${freeTrialFilter === 'ACTIVE' ? 'active' : ''}`}
              onClick={() => { setFreeTrialFilter('ACTIVE'); setCurrentPage(1); }}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: freeTrialFilter === 'ACTIVE' ? '1.5px solid #13b782' : undefined }}
              title="Click to view Active Free Trials"
            >
              <div className="icon-container">
                <Activity size={24} color="#13b782" />
              </div>
              <div>
                <div className="value">{freeTrialCounts.activeNodes}</div>
                <div className="label">ACTIVE</div>
              </div>
            </div>

            <div 
              className={`freetrial-insight-card ${freeTrialFilter === 'EXPIRING' ? 'active' : ''}`}
              onClick={() => { setFreeTrialFilter('EXPIRING'); setCurrentPage(1); }}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: freeTrialFilter === 'EXPIRING' ? '1.5px solid #f59e0b' : undefined }}
              title="Click to view Expiring Trials"
            >
              <div className="icon-container">
                <Clock size={24} color="#f59e0b" />
              </div>
              <div>
                <div className="value">{freeTrialCounts.expiring}</div>
                <div className="label">EXPIRING (T-24H)</div>
              </div>
            </div>

            <div 
              className={`freetrial-insight-card ${freeTrialFilter === 'CLOSED CONVERSION' ? 'active' : ''}`}
              onClick={() => { setFreeTrialFilter('CLOSED CONVERSION'); setCurrentPage(1); }}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease', border: freeTrialFilter === 'CLOSED CONVERSION' ? '1.5px solid #3b82f6' : undefined }}
              title="Click to view Closed Conversions"
            >
              <div className="icon-container">
                <CheckCircle size={24} color="#3b82f6" />
              </div>
              <div>
                <div className="value">{freeTrialCounts.closed}</div>
                <div className="label">CLOSED CONVERSION</div>
              </div>
            </div>
          </div>

          <div className="followup-filter-container">
            <div className={`followup-filter-tab ${freeTrialFilter === 'TODAY' ? 'active' : ''}`} onClick={() => { setFreeTrialFilter('TODAY'); setCurrentPage(1); }}>TODAY FREE TRIAL</div>
            <div className={`followup-filter-tab ${freeTrialFilter === 'ACTIVE' ? 'active' : ''}`} onClick={() => { setFreeTrialFilter('ACTIVE'); setCurrentPage(1); }}>ACTIVE</div>
            <div className={`followup-filter-tab ${freeTrialFilter === 'EXPIRING' ? 'active' : ''}`} onClick={() => { setFreeTrialFilter('EXPIRING'); setCurrentPage(1); }}>EXPIRING (T-24H)</div>
            <div className={`followup-filter-tab ${freeTrialFilter === 'CLOSED CONVERSION' ? 'active' : ''}`} onClick={() => { setFreeTrialFilter('CLOSED CONVERSION'); setCurrentPage(1); }}>CLOSED CONVERSION</div>
            <div className={`followup-filter-tab ${freeTrialFilter === 'ALL' ? 'active' : ''}`} onClick={() => { setFreeTrialFilter('ALL'); setCurrentPage(1); }}>ALL</div>
          </div>

          <div className="freetrial-search-row">
            <div className="freetrial-search-container">
              <Search size={16} color="var(--text-secondary)" />
              <input 
                type="text" 
                placeholder="Search by lead name or phone..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="export-btn" style={{ margin: 0 }}>
              <Filter size={14} /> ADVANCED
            </button>
          </div>
        </>
      ) : (
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ margin: 0, marginRight: '24px', display: 'flex', alignItems: 'center', gap: '16px' }}>
              {title}
            </h1>

            {isAdmin && !filterStatus && (
              <div style={{ display: 'flex', background: 'var(--bg-secondary)', borderRadius: '8px', padding: '4px', border: '1px solid var(--border-color)', marginRight: 'auto' }}>
                <button 
                  onClick={() => setAdminViewMode('my')}
                  style={{ padding: '6px 12px', background: adminViewMode === 'my' ? 'var(--accent-color)' : 'transparent', color: adminViewMode === 'my' ? 'white' : 'var(--text-secondary)', border: 'none', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  MY LEADS
                </button>
                <button 
                  onClick={() => setAdminViewMode('all')}
                  style={{ padding: '6px 12px', background: adminViewMode === 'all' ? 'var(--accent-color)' : 'transparent', color: adminViewMode === 'all' ? 'white' : 'var(--text-secondary)', border: 'none', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  ALL LEADS (ADMIN)
                </button>
              </div>
            )}
          </div>
          
          {!showForm && showAddButton && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <button className="btn-primary" onClick={() => {
                if (title === 'Follow Up') {
                  startInlineAdd();
                } else if (customAddAction) {
                  customAddAction();
                } else {
                  setShowForm(true);
                }
              }}>
                <UserPlus size={18} style={{ marginRight: '8px' }} />
                {title === 'Follow Up' ? 'Add Row' : 'Add Contact'}
              </button>
            </div>
          )}
        </div>
      )}

      {showForm && (
        <div className="lead-modal-overlay">
          <div className="lead-modal">
            <div className="lead-modal-header">
              <div>
                <h2>{title === 'Follow Up' ? 'SCHEDULE FOLLOW-UP' : `ADD ${title === 'Leads' ? 'LEAD' : title.toUpperCase()}`}</h2>
                <p>ADDING NEW {title === 'Follow Up' ? 'FOLLOW-UP' : (title === 'Leads' ? 'LEAD' : title.toUpperCase())} TO SYSTEM</p>
              </div>
              <button type="button" className="close-modal-btn" onClick={() => setShowForm(false)}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleAddContact}>
              <div className="lead-modal-body">
                <div className="lead-form-row">
                  <div className="lead-form-group">
                    <label>{(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? 'ENTITY NAME' : 'FULL NAME *'}</label>
                    <div className="lead-input-container">
                      <User size={18} className="lead-input-icon" />
                      <input type="text" name="name" required value={formData.name || ''} onChange={handleInputChange} placeholder={(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? "Organization / Client Name" : "e.g. Rahul Sharma"} />
                    </div>
                  </div>
                  <div className="lead-form-group">
                    <label>{(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? 'UPLINK NUMBER' : 'MOBILE NUMBER *'}</label>
                    <div className="lead-input-container">
                      <Phone size={18} className="lead-input-icon" />
                      <input type="text" name="phone" required value={formData.phone || ''} onChange={handleInputChange} placeholder="Enter 10 Digit Number" />
                    </div>
                  </div>
                </div>
                
                <div className="lead-form-row">
                  <div className="lead-form-group" style={{ width: '100%' }}>
                    <label>{(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? 'OPERATIONAL LOCATION' : 'LOCATION'}</label>
                    <div className="lead-input-container">
                      <MapPin size={18} className="lead-input-icon" />
                      <input type="text" name="location" value={formData.location || ''} onChange={handleInputChange} placeholder="e.g. Indore, MP" />
                    </div>
                  </div>
                </div>

                {(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? (
                  <>
                    <div className="lead-form-row">
                      <div className="lead-form-group">
                        <label>ACTIVATION DATE *</label>
                        <div className="lead-input-container">
                          <Calendar size={18} className="lead-input-icon" />
                          <input
                            type="date"
                            name="activationDate"
                            value={formData.activationDate || ''}
                            min={new Date().toISOString().split('T')[0]}
                            onChange={handleInputChange}
                            required
                            style={{ colorScheme: 'dark', ...(!formData.activationDate ? { border: '1.5px solid #f87171', borderRadius: '8px' } : {}) }}
                          />
                        </div>
                      </div>
                      <div className="lead-form-group">
                        <label>EXPIRATION MARKER *</label>
                        <div className="lead-input-container">
                          <Calendar size={18} className="lead-input-icon" />
                          <input
                            type="date"
                            name="expirationDate"
                            value={formData.expirationDate || ''}
                            min={formData.activationDate || new Date().toISOString().split('T')[0]}
                            onChange={handleInputChange}
                            required
                            style={{ colorScheme: 'dark', ...(!formData.expirationDate ? { border: '1.5px solid #f87171', borderRadius: '8px' } : {}) }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="lead-form-row">
                      <div className="lead-form-group">
                        <label>FOLLOW-UP TIME</label>
                        <div className="lead-input-container">
                          <Clock size={18} className="lead-input-icon" />
                          <input
                            type="time"
                            name="followUpTime"
                            value={formData.followUpTime || ''}
                            onChange={handleInputChange}
                            style={{ colorScheme: 'dark' }}
                          />
                        </div>
                      </div>
                      <div className="lead-form-group" style={{ justifyContent: 'center' }}>
                        <label style={{ opacity: 0.6 }}>QUICK TIME PRESETS</label>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', height: '46px', flexWrap: 'wrap' }}>
                          {['10:00', '12:00', '15:00', '17:00'].map(t => {
                            const [h, m] = t.split(':');
                            const label = `${parseInt(h, 10) > 12 ? parseInt(h, 10) - 12 : parseInt(h, 10)}:${m} ${parseInt(h, 10) >= 12 ? 'PM' : 'AM'}`;
                            const isSelected = formData.followUpTime === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setFormData(prev => ({ ...prev, followUpTime: t }))}
                                style={{
                                  background: isSelected ? '#13b782' : 'var(--bg-secondary)',
                                  color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                                  border: `1px solid ${isSelected ? '#13b782' : 'var(--border-color)'}`,
                                  borderRadius: '8px',
                                  padding: '8px 12px',
                                  fontSize: '11px',
                                  fontWeight: '800',
                                  letterSpacing: '0.5px',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  isAdmin && (
                    <div className="lead-form-row">
                      <div className="lead-form-group">
                        <label>LEAD POOL *</label>
                        <select name="pool" value={formData.pool || 'FRESH'} onChange={handleInputChange} required style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                          <option value="FRESH">🟢 FRESH</option>
                          <option value="POTENTIAL">🔵 POTENTIAL</option>
                          <option value="PRIME">🟣 PRIME</option>
                          <option value="NINJA">🟠 NINJA</option>
                          <option value="DIGITAL">🔴 DIGITAL</option>
                        </select>
                      </div>
                      <div className="lead-form-group">
                        <label>LEAD ALLOT</label>
                        <select name="assignedTo" value={formData.assignedTo || ''} onChange={handleInputChange} style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                          <option value="">NOT ASSIGNED</option>
                          {assignableUsers.map((manager, idx) => (
                            <option key={idx} value={manager.username || manager.name || manager.id}>
                              {manager.username || manager.name || manager.id}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )
                )}
                
                <div className="lead-form-group">
                  <label>{(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? 'SESSION DESCRIPTION / NOTES' : 'DESCRIPTION / NOTES'}</label>
                  <div className="lead-input-container" style={{ alignItems: 'flex-start' }}>
                    <FileText size={18} className="lead-input-icon" style={{ marginTop: '12px' }} />
                    <textarea name="description" value={formData.description || ''} onChange={handleInputChange} placeholder={(title === 'Follow Up' || formData.targetStatus === 'FOLLOW UP') ? "Enter trial context or technical parameters..." : "Enter interaction notes or lead description..."} rows="4"></textarea>
                  </div>
                </div>
              </div>
              
              <div className="lead-modal-footer">
                <button type="button" className="modal-cancel-btn" onClick={() => setShowForm(false)}>CANCEL</button>
                <button type="submit" className="modal-commit-btn">SUBMIT</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card table-container">
          <table className="data-table">
            <thead>
              <tr>
                {title === 'Follow Up' || title === 'Free Trial' ? (
                  <>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>NAME</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>NUMBER</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>LOCATION</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>LIVE STATE</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>Time</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>DESCRIPTION</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)', textAlign: 'right' }}>OPERATIONS</th>
                  </>
                ) : (
                  <>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>{title === 'Sales Order' ? 'NAME' : 'PROSPECT NAME'}</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>{title === 'Sales Order' ? 'NUMBER' : 'MOBILE NUMBER'}</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>{title === 'Sales Order' ? 'AMOUNT' : 'LOCATION'}</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)' }}>{title === 'Sales Order' ? 'EXECUTION DATE' : 'DESCRIPTION'}</th>
                    <th style={{ letterSpacing: '1.5px', fontSize: '10px', fontWeight: '800', color: 'var(--text-secondary)', textAlign: 'right' }}>ACTIONS</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {inlineAdding && title === 'Follow Up' && (
                <tr style={{ background: 'var(--bg-surface)' }}>
                  <td>
                    <input className="hrm-inline-input" type="text" placeholder="Enter name..." value={inlineFormData.name} onChange={e => setInlineFormData({...inlineFormData, name: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)' }} />
                  </td>
                  <td>
                    <input className="hrm-inline-input" type="text" placeholder="Enter number..." value={inlineFormData.phone} onChange={e => setInlineFormData({...inlineFormData, phone: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)' }} />
                  </td>
                  <td>
                    <input className="hrm-inline-input" type="text" placeholder="Enter location..." value={inlineFormData.location} onChange={e => setInlineFormData({...inlineFormData, location: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)' }} />
                  </td>
                  <td>
                    <select className="hrm-inline-select" value={inlineFormData.status} onChange={e => setInlineFormData({...inlineFormData, status: e.target.value})} style={{ width: '100%', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)' }}>
                      <option value="FOLLOW UP">FOLLOW UP</option>
                      <option value="POTENTIAL">POTENTIAL</option>
                      <option value="PRIME">PRIME</option>
                      <option value="NINJA">NINJA</option>
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <input type="date" value={inlineFormData.expirationDate} onChange={e => setInlineFormData({...inlineFormData, expirationDate: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)', colorScheme: 'dark' }} />
                      <input type="time" value={inlineFormData.followUpTime || ''} onChange={e => setInlineFormData({...inlineFormData, followUpTime: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)', colorScheme: 'dark' }} />
                    </div>
                  </td>
                  <td>
                    <input className="hrm-inline-input" type="text" placeholder="Enter description..." value={inlineFormData.description} onChange={e => setInlineFormData({...inlineFormData, description: e.target.value})} style={{ width: '100%', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px', color: 'var(--text-primary)' }} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button onClick={handleInlineSave} style={{ background: 'transparent', border: '1px solid var(--border-color)', color: '#10b981', cursor: 'pointer', borderRadius: '4px', padding: '4px 8px', display: 'flex', alignItems: 'center' }} title="Save">
                        <Check size={16} />
                      </button>
                      <button onClick={() => setInlineAdding(false)} style={{ background: 'transparent', border: '1px solid var(--border-color)', color: '#ef4444', cursor: 'pointer', borderRadius: '4px', padding: '4px 8px', display: 'flex', alignItems: 'center' }} title="Cancel">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              )}
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={title === 'Follow Up' || title === 'Free Trial' ? "7" : "5"} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                    {title === 'Follow Up' ? (
                      <span style={{ fontSize: '13px', fontWeight: '800', fontStyle: 'italic', letterSpacing: '2px', opacity: 0.5 }}>NO ACTIVE PERSISTENCE NODES DETECTED.</span>
                    ) : title === 'Free Trial' ? (
                      <span style={{ fontSize: '13px', fontWeight: '800', fontStyle: 'italic', letterSpacing: '2px', opacity: 0.5 }}>
                        {freeTrialFilter === 'TODAY' ? 'NO TRIAL SESSIONS REGISTERED FOR TODAY.' : 'NO ACTIVE TRIAL SESSIONS DETECTED.'}
                      </span>
                    ) : (
                      `No contacts found. ${showAddButton ? 'Click "Add Contact" to create one.' : ''}`
                    )}
                  </td>
                </tr>
              ) : currentRecords.map(contact => (
                <tr key={contact.id}>
                  {title === 'Follow Up' || title === 'Free Trial' ? (
                    <>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '15px' }}>{contact.name}</span>
                          {isAdmin && contact.assignedTo && (
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Allotted to: <span style={{ color: 'var(--accent-color)', fontWeight: 'bold' }}>{contact.assignedTo}</span></span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span onClick={() => handleDialContact(contact)} style={{ fontWeight: '700', color: 'var(--accent-color)', fontSize: '13px', cursor: 'pointer' }} title="Click to dial">{contact.phone}</span>
                        </div>
                      </td>
                      <td><span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '13px' }}>{contact.location || 'N/A'}</span></td>
                      <td>
                        <span 
                          className="status-badge active"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDropdown(contact.id);
                            setSelectingStatusFor(contact.id);
                          }}
                          style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          title="Click to change status"
                        >
                          {contact.status || (title === 'Free Trial' ? 'FREE TRIAL' : 'PENDING')} <span style={{ fontSize: '9px', opacity: 0.7 }}>▾</span>
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: '600', fontSize: '12px' }}>
                            {contact.activationDate && contact.expirationDate 
                              ? `${contact.activationDate} to ${contact.expirationDate}` 
                              : (contact.expirationDate ? `Until ${contact.expirationDate}` : (contact.activationDate ? `From ${contact.activationDate}` : 'Active Trial'))}
                          </span>
                          {(contact.followUpTime || contact.time) && (
                            <span style={{ color: '#10b981', fontWeight: '700', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Clock size={12} /> {formatTime(contact.followUpTime || contact.time)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td><span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px', whiteSpace: 'pre-wrap' }}>{contact.description || 'N/A'}</span></td>
                    </>
                  ) : (
                    <>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '15px' }}>{contact.name}</span>
                          <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span 
                              className="status-badge active"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDropdown(contact.id);
                                setSelectingStatusFor(contact.id);
                              }}
                              style={{ cursor: 'pointer', fontSize: '10px', padding: '1px 8px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                              title="Click to change status"
                            >
                              {contact.status || 'NO STATUS'} <span style={{ fontSize: '8px', opacity: 0.7 }}>▾</span>
                            </span>
                            {contact.recycleCount > 0 && (
                              <span 
                                style={{
                                  fontSize: '9px',
                                  padding: '1px 7px',
                                  borderRadius: '6px',
                                  background: 'rgba(234, 88, 12, 0.15)',
                                  color: '#fb923c',
                                  border: '1px solid rgba(234, 88, 12, 0.35)',
                                  fontWeight: '800',
                                  letterSpacing: '0.5px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                                title={`Recycled ${contact.recycleCount} time(s). Previous status was: ${contact.previousStatus || 'N/A'}`}
                              >
                                🔄 {contact.recycleCount > 1 ? `RE-DIAL #${contact.recycleCount}` : 'RECYCLED'} {contact.previousStatus ? `(${contact.previousStatus})` : ''}
                              </span>
                            )}
                            {isAdmin && contact.assignedTo && (
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Allotted to: <span style={{ color: 'var(--accent-color)', fontWeight: 'bold' }}>{contact.assignedTo}</span></span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span 
                            onClick={() => handleDialContact(contact)}
                            style={{ fontWeight: '700', color: 'var(--accent-color)', fontSize: '13px', cursor: 'pointer' }}
                            title="Click to dial"
                          >
                            {contact.phone}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '13px' }}>
                          {title === 'Sales Order' ? (contact.amount ? `₹${contact.amount}` : 'N/A') : (contact.location || 'N/A')}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px', whiteSpace: 'pre-wrap' }}>
                          {title === 'Sales Order' ? (contact.executionDate || 'N/A') : (contact.description || 'N/A')}
                        </span>
                      </td>
                    </>
                  )}

                  <td style={{ textAlign: 'right' }}>
                      <div className="action-buttons-group" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        
                        <div style={{ position: 'relative' }}>
                          <button 
                            className="icon-btn" 
                            onClick={() => setActiveDropdown(activeDropdown === contact.id ? null : contact.id)}
                            style={{ border: '1px solid var(--border-color)', color: 'var(--text-secondary)', borderRadius: '6px', padding: '6px', background: 'var(--bg-secondary)', cursor: 'pointer' }}
                          >
                            <MoreHorizontal size={16} />
                          </button>
                          
                          {activeDropdown === contact.id && (
                            <div style={{ position: 'absolute', right: '0', top: '100%', marginTop: '4px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0', zIndex: 10, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)', minWidth: '220px', overflow: 'hidden' }}>
                              
                              {selectingStatusFor === contact.id ? (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-color)' }}>
                                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-secondary)', letterSpacing: '1.5px', textTransform: 'uppercase' }}>SELECT STATUS</span>
                                    <button onClick={() => setSelectingStatusFor(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 0, display: 'flex', alignItems: 'center' }} title="Back to Actions">
                                      <ArrowLeft size={16} />
                                    </button>
                                  </div>
                                  <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                                    {[
                                      "INTERESTED", "FREE TRIAL", "ACCOUNT OPEN", "FOLLOW UP", "CALL BACK", "NPC", "VOICE MAIL",
                                      "SWITCH OFF", "BUSY TONE", "NOT REACHABLE", "NOT INTERESTED", "DND", "CALL CUT"
                                    ].map(status => (
                                      <button 
                                        key={status}
                                        onClick={() => handleStatusChange(contact.id, status)}
                                        style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '12px 20px', background: contact.status === status ? 'var(--bg-color)' : 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: contact.status === status ? 'var(--accent-color)' : 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '12px', fontWeight: '800', letterSpacing: '0.5px' }}
                                        onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                        onMouseOut={e => { e.currentTarget.style.background = contact.status === status ? 'var(--bg-color)' : 'transparent'; }}
                                      >
                                        <CheckCircle size={14} style={{ opacity: contact.status === status ? 1 : 0.2, color: contact.status === status ? 'var(--accent-color)' : 'var(--text-secondary)' }} /> {status}
                                      </button>
                                    ))}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div 
                                    onClick={() => setSelectingStatusFor(contact.id)}
                                    style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}
                                    title="Click to change status"
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                      <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-secondary)', letterSpacing: '1.5px', textTransform: 'uppercase' }}>NODE ACTIONS</span>
                                      <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--accent-color)' }}>CHANGE ▾</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-secondary)' }}>Current Status:</span>
                                      <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--accent-color)', padding: '2px 8px', background: 'var(--bg-color)', borderRadius: '12px' }}>
                                        {contact.status || 'NO STATUS SET'}
                                      </span>
                                    </div>
                                  </div>
                                  
                                  <button 
                                    onClick={() => setSelectingStatusFor(contact.id)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--accent-color)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
                                  >
                                    <CheckCircle size={16} /> CHANGE STATUS
                                  </button>

                                  {canEdit(contact) ? (
                                    <button 
                                      onClick={() => { handleEditClick(contact); setActiveDropdown(null); }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                      onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                      onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                    >
                                      <Edit size={16} /> EDIT DETAILS
                                    </button>
                                  ) : (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px', opacity: 0.4, cursor: 'not-allowed' }}>
                                      <Edit size={16} /> EDIT DETAILS
                                      <span style={{ fontSize: '9px', marginLeft: 'auto', letterSpacing: '1px' }}>NO ACCESS</span>
                                    </div>
                                  )}
                                  
                                  <button 
                                    onClick={() => { navigate('/salesorder', { state: { upgradeContact: contact } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <CreditCard size={16} /> SALES ORDER
                                  </button>

                                  <button 
                                    onClick={() => { navigate('/freetrial', { state: { upgradeContact: contact, targetStatus: 'FREE TRIAL' } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <Activity size={16} /> FREE TRIAL
                                  </button>

                                  <button 
                                    onClick={() => { navigate('/followup', { state: { upgradeContact: contact, targetStatus: 'FOLLOW UP' } }); setActiveDropdown(null); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; e.currentTarget.style.color = '#3b82f6'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                  >
                                    <Calendar size={16} /> FOLLOW UP
                                  </button>


                                  {isAdmin && (
                                    <button 
                                      onClick={() => { handleDelete(contact.id); setActiveDropdown(null); }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '16px 20px', background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', textAlign: 'left', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}
                                      onMouseOver={e => { e.currentTarget.style.background = 'var(--bg-color)'; }}
                                      onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                      <Trash2 size={16} /> DELETE
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination 
            totalRecords={totalCount} 
            recordsPerPage={recordsPerPage} 
            currentPage={currentPage} 
            onPageChange={setCurrentPage} 
            onRecordsPerPageChange={setRecordsPerPage} 
          />
        </div>


      {/* Edit Modal */}
      {editingId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-secondary)', borderRadius: '12px', width: '650px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', borderTop: '6px solid var(--accent-color)' }}>
            
            <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ color: 'var(--text-primary)', fontSize: '20px', fontWeight: '900', margin: '0 0 6px 0', letterSpacing: '0.5px' }}>MODIFY LEAD NODE</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '10px', margin: 0, fontWeight: '800', letterSpacing: '1px', textTransform: 'uppercase' }}>UPDATING EXISTING SECURE DATA</p>
              </div>
              <button onClick={() => setEditingId(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '32px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
                <div>
                  <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>FULL NAME *</label>
                  <input 
                    type="text"
                    value={editFormData.name || ''}
                    onChange={e => setEditFormData({...editFormData, name: e.target.value})}
                    style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>MOBILE NUMBER *</label>
                  <input 
                    type="text"
                    value={editFormData.phone || ''}
                    onChange={e => setEditFormData({...editFormData, phone: e.target.value})}
                    style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>LOCATION</label>
                <input 
                  type="text"
                  value={editFormData.location || ''}
                  onChange={e => setEditFormData({...editFormData, location: e.target.value})}
                  style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none' }}
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                  <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>STATUS</label>
                  <select
                    value={editFormData.status || ''}
                    onChange={e => setEditFormData({...editFormData, status: e.target.value})}
                    style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '13px', outline: 'none', fontWeight: '800' }}
                  >
                    <option value="">-- NO STATUS --</option>
                    {[
                      "INTERESTED", "FREE TRIAL", "ACCOUNT OPEN", "FOLLOW UP", "CALL BACK", "SALES ORDER", "NPC", "VOICE MAIL",
                      "SWITCH OFF", "BUSY TONE", "NOT REACHABLE", "NOT INTERESTED", "DND", "CALL CUT"
                    ].map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

              {(title === 'Follow Up' || editFormData.status === 'FOLLOW UP') && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                  <div>
                    <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>EXPIRATION / CALLBACK DATE</label>
                    <input 
                      type="date"
                      value={editFormData.expirationDate || ''}
                      onChange={e => setEditFormData({...editFormData, expirationDate: e.target.value})}
                      style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none', colorScheme: 'dark' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>FOLLOW-UP TIME</label>
                    <input 
                      type="time"
                      value={editFormData.followUpTime || editFormData.time || ''}
                      onChange={e => setEditFormData({...editFormData, followUpTime: e.target.value, time: e.target.value})}
                      style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none', colorScheme: 'dark' }}
                    />
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '10px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px' }}>DESCRIPTION / NOTES</label>
                <textarea 
                  value={editFormData.description || ''}
                  onChange={e => setEditFormData({...editFormData, description: e.target.value})}
                  placeholder="Enter interaction notes or lead description..."
                  style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', color: 'var(--text-primary)', fontSize: '14px', outline: 'none', minHeight: '120px', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '24px' }}>
                <button onClick={() => setEditingId(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontSize: '12px', fontWeight: '800', letterSpacing: '1px', cursor: 'pointer' }}>
                  CANCEL
                </button>
                <button onClick={handleSaveEdit} style={{ background: 'var(--accent-color)', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '12px 24px', fontSize: '12px', fontWeight: '800', letterSpacing: '1px', cursor: 'pointer', boxShadow: '0 4px 6px -1px rgba(19, 183, 130, 0.2)' }}>
                  SUBMIT
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ===== DUPLICATE NUMBER POPUP ===== */}
      {duplicatePopup && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            border: '1px solid rgba(239,68,68,0.4)',
            borderRadius: '20px', padding: '40px 36px', maxWidth: '440px', width: '90%',
            boxShadow: '0 25px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(239,68,68,0.15)',
            textAlign: 'center', fontFamily: 'inherit'
          }}>
            {/* Icon */}
            <div style={{
              width: '72px', height: '72px', borderRadius: '50%',
              background: duplicatePopup.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
              border: `2px solid ${duplicatePopup.type === 'success' ? '#10b981' : '#ef4444'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px', fontSize: '32px'
            }}>
              {duplicatePopup.type === 'success' ? '✅' : '⚠️'}
            </div>

            {/* Title */}
            <div style={{
              fontSize: '11px', fontWeight: '800', letterSpacing: '2px',
              color: duplicatePopup.type === 'success' ? '#10b981' : '#ef4444',
              marginBottom: '12px'
            }}>
              {duplicatePopup.type === 'success' ? '✓ IMPORT SUCCESSFUL' : '⚡ DUPLICATE NUMBERS FOUND'}
            </div>

            {duplicatePopup.type === 'single' && (
              <>
                <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>
                  Number Already Exists
                </h2>
                <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.6', margin: '0 0 28px' }}>
                  This phone number is already registered in the CRM.<br />
                  <strong style={{ color: '#f59e0b' }}>Duplicate entries are not allowed.</strong>
                </p>
              </>
            )}

            {duplicatePopup.type === 'import' && (
              <>
                <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>
                  Import Completed
                </h2>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', margin: '0 0 20px' }}>
                  <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '12px', padding: '14px 20px' }}>
                    <div style={{ color: '#10b981', fontSize: '28px', fontWeight: '800' }}>{duplicatePopup.added}</div>
                    <div style={{ color: '#64748b', fontSize: '11px', fontWeight: '600', letterSpacing: '1px', marginTop: '4px' }}>IMPORTED</div>
                  </div>
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '12px', padding: '14px 20px' }}>
                    <div style={{ color: '#ef4444', fontSize: '28px', fontWeight: '800' }}>{duplicatePopup.skipped}</div>
                    <div style={{ color: '#64748b', fontSize: '11px', fontWeight: '600', letterSpacing: '1px', marginTop: '4px' }}>DUPLICATES</div>
                  </div>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '13px', lineHeight: '1.6', margin: '0 0 6px' }}>
                  <strong style={{ color: '#f1f5f9' }}>{duplicatePopup.added}</strong> fresh leads imported into <strong style={{ color: '#10b981' }}>{duplicatePopup.pool}</strong>.
                </p>
                <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 24px' }}>
                  <strong style={{ color: '#ef4444' }}>{duplicatePopup.skipped}</strong> duplicate numbers found.
                  Click <strong style={{ color: '#f59e0b' }}>Download</strong> to save the duplicate list as Excel.
                </p>
              </>
            )}

            {duplicatePopup.type === 'success' && (
              <>
                <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>
                  All Leads Imported!
                </h2>
                <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.6', margin: '0 0 28px' }}>
                  <strong style={{ color: '#10b981' }}>{duplicatePopup.added}</strong> leads successfully added to <strong style={{ color: '#f1f5f9' }}>{duplicatePopup.pool}</strong>.
                  No duplicates found.
                </p>
              </>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '10px', flexDirection: duplicatePopup.type === 'import' ? 'column' : 'column' }}>
              {/* Download button — only for import type with skipped data */}
              {duplicatePopup.type === 'import' && duplicatePopup.skippedRows && (
                <button
                  onClick={() => {
                    const ws = XLSX.utils.json_to_sheet(duplicatePopup.skippedRows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Duplicate Leads');
                    XLSX.writeFile(wb, `Duplicate_Leads_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                    color: '#fff', border: 'none', borderRadius: '10px',
                    padding: '14px 48px', fontSize: '12px', fontWeight: '800',
                    letterSpacing: '1.5px', cursor: 'pointer', width: '100%',
                    boxShadow: '0 4px 20px rgba(245,158,11,0.4)',
                    marginBottom: '8px'
                  }}
                >
                  📥 DOWNLOAD DUPLICATE EXCEL
                </button>
              )}

              {/* Dismiss Button */}
              <button
                onClick={() => setDuplicatePopup(null)}
                style={{
                  background: duplicatePopup.type === 'success'
                    ? 'linear-gradient(135deg, #10b981, #059669)'
                    : 'linear-gradient(135deg, #475569, #334155)',
                  color: '#fff', border: 'none', borderRadius: '10px',
                  padding: '14px 48px', fontSize: '12px', fontWeight: '800',
                  letterSpacing: '1.5px', cursor: 'pointer', width: '100%',
                  boxShadow: duplicatePopup.type === 'success'
                    ? '0 4px 20px rgba(16,185,129,0.4)'
                    : '0 4px 20px rgba(0,0,0,0.3)'
                }}
              >
                DISMISS
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContactsManager;
