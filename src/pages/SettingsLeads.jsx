import React, { useState, useRef, useEffect } from 'react';
import {
  Upload, Trash2, Database, AlertTriangle, RefreshCw, Plus, Download,
  RotateCcw, Users, Clock, ArrowRight, CheckCircle, Info, Layers, Eye, Sliders, Clipboard
} from 'lucide-react';
import * as XLSX from 'xlsx';

const SettingsLeads = () => {
  // Navigation inside Leads Management
  const [activeSection, setActiveSection] = useState('recycle'); // 'recycle', 'quotas', 'import', 'purge', 'all'

  // Pool & Limit State
  const [importPool, setImportPool] = useState('FRESH');
  const [importMethod, setImportMethod] = useState('paste'); // 'paste' or 'file'
  const [pasteText, setPasteText] = useState('');
  const [pastePool, setPastePool] = useState('FRESH');
  const [deletePool, setDeletePool] = useState('FRESH');
  const [isProcessing, setIsProcessing] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastImportBatchId, setLastImportBatchId] = useState(null);
  const [duplicatePopup, setDuplicatePopup] = useState(null);
  const [poolLimits, setPoolLimits] = useState({});
  const [editingLimitPool, setEditingLimitPool] = useState(null);
  const [limitFormData, setLimitFormData] = useState({ batch_size: 10, max_total: 600, max_unread: 10 });
  const [pendingImportData, setPendingImportData] = useState(null);
  const [importMapping, setImportMapping] = useState({ name: '1', phone: '2', location: '3' });

  // Data Recycling & Reassignment State
  const [usersList, setUsersList] = useState([]);
  const [recycleMode, setRecycleMode] = useState('status'); // 'status' or 'user'
  const [selectedDispositions, setSelectedDispositions] = useState(['NPC', 'NOT INTERESTED', 'CALL CUT', 'VOICE MAIL']);
  const [recycleCooldownDays, setRecycleCooldownDays] = useState(0); // Default: 0 (Immediate / Anytime)
  const [recycleSourceUser, setRecycleSourceUser] = useState('ALL');
  const [recycleSourcePool, setRecycleSourcePool] = useState('ALL');
  const [recycleTargetType, setRecycleTargetType] = useState('POOL'); // 'POOL' or 'INDIVIDUAL'
  const [recycleTargetPool, setRecycleTargetPool] = useState('FRESH');
  const [recycleTargetUser, setRecycleTargetUser] = useState('');
  const [isRecycling, setIsRecycling] = useState(false);
  const [recycleToast, setRecycleToast] = useState(null);

  const [reassignFromUser, setReassignFromUser] = useState('');
  const [reassignToUser, setReassignToUser] = useState('POOL');
  const [reassignTargetPool, setReassignTargetPool] = useState('POTENTIAL');
  const [reassignLeadType, setReassignLeadType] = useState('ALL_UNREACHED');
  const [isReassigning, setIsReassigning] = useState(false);

  const fileInputRef = useRef(null);
  const pools = ['FRESH', 'NINJA', 'DIGITAL', 'PRIME', 'POTENTIAL'];

  const fetchContacts = (silent = false) => {
    if (!silent) setIsRefreshing(true);
    fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => setContacts(Array.isArray(data) ? data : []))
      .catch(err => {
        console.error('Failed to fetch contacts:', err);
        if (!silent) setContacts([]);
      })
      .finally(() => {
        if (!silent) setIsRefreshing(false);
      });
  };

  useEffect(() => {
    fetchContacts();
    fetch('/api/pool-limits')
      .then(res => res.json())
      .then(data => setPoolLimits(prev => ({ ...prev, ...data })))
      .catch(console.error);

    fetch('/api/users')
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setUsersList(data); })
      .catch(console.error);

    const intervalId = setInterval(() => {
      fetchContacts(true);
    }, 4000);

    return () => clearInterval(intervalId);
  }, []);

  const showRecycleNotification = (msg) => {
    setRecycleToast(msg);
    setTimeout(() => setRecycleToast(null), 4000);
  };

  const getPoolCount = (poolName) => {
    return contacts.filter(c => c.pool === poolName && !c.assignedTo).length;
  };

  const getRecycledPoolCount = (poolName) => {
    return contacts.filter(c => c.pool === poolName && c.recycleCount > 0).length;
  };

  const getDispositionsCounts = () => {
    const list = Array.isArray(contacts) ? contacts : [];
    let npc = 0, callback = 0, switchOffBusy = 0, unread = 0, notInterested = 0, callCut = 0, voiceMail = 0;
    list.forEach(c => {
      const s = (c.status || '').trim().toUpperCase();
      if (s === 'NPC') npc++;
      else if (s === 'CALL BACK') callback++;
      else if (s === 'NOT INTERESTED') notInterested++;
      else if (s === 'CALL CUT') callCut++;
      else if (s === 'VOICE MAIL') voiceMail++;
      else if (['SWITCH OFF', 'BUSY TONE', 'NOT REACHABLE'].includes(s)) switchOffBusy++;
      else if (!s || s === 'NEW' || s === 'UNREAD') unread++;
    });
    return { npc, callback, notInterested, callCut, voiceMail, switchOffBusy, unread };
  };

  const getCountForDisposition = (dispId) => {
    const list = Array.isArray(contacts) ? contacts : [];
    const target = String(dispId).trim().toUpperCase();
    if (target === 'UNREAD') {
      return list.filter(c => {
        const s = (c.status || '').trim().toUpperCase();
        return !s || s === 'NEW' || s === 'UNREAD';
      }).length;
    }
    return list.filter(c => (c.status || '').trim().toUpperCase() === target).length;
  };

  const getRecycleMatchingCount = () => {
    const list = Array.isArray(contacts) ? contacts : [];
    if (list.length === 0 || selectedDispositions.length === 0) return 0;
    const normalized = selectedDispositions.map(s => String(s).trim().toUpperCase());

    return list.filter(c => {
      const s = (c.status || '').trim().toUpperCase();
      if (normalized.includes('UNREAD') && (!s || s === 'NEW' || s === 'UNREAD')) {
        // match unread
      } else if (!normalized.includes(s)) {
        return false;
      }
      if (recycleSourceUser !== 'ALL') {
        if ((c.assignedTo || '').trim().toLowerCase() !== recycleSourceUser.trim().toLowerCase()) return false;
      }
      if (recycleSourcePool !== 'ALL') {
        if ((c.pool || '').trim().toUpperCase() !== recycleSourcePool.trim().toUpperCase()) return false;
      }
      if (recycleCooldownDays > 0) {
        const contactTime = c.lastUpdated || c.updatedAt || c.date || c.createdAt || c.id;
        if (contactTime) {
          const contactDate = new Date(contactTime);
          if (!isNaN(contactDate.getTime())) {
            const ageDays = (Date.now() - contactDate.getTime()) / (1000 * 60 * 60 * 24);
            if (ageDays < recycleCooldownDays) return false;
          }
        }
      }
      return true;
    }).length;
  };

  const getReassignMatchingCount = () => {
    const list = Array.isArray(contacts) ? contacts : [];
    if (list.length === 0 || !reassignFromUser) return 0;
    return list.filter(c => {
      if ((c.assignedTo || '').trim().toLowerCase() !== reassignFromUser.trim().toLowerCase()) return false;
      const s = (c.status || '').trim().toUpperCase();
      if (reassignLeadType === 'UNREAD') return !s || s === 'NEW' || s === 'UNREAD';
      if (reassignLeadType === 'NPC_CALLBACK') return s === 'NPC' || s === 'CALL BACK';
      if (reassignLeadType === 'ALL_UNREACHED') {
        return ['NPC', 'CALL BACK', 'SWITCH OFF', 'BUSY TONE', 'NOT REACHABLE', 'VOICE MAIL', 'CALL CUT'].includes(s);
      }
      return true;
    }).length;
  };

  const handleExecuteRecycle = () => {
    if (recycleTargetType === 'INDIVIDUAL' && !recycleTargetUser) {
      showRecycleNotification('⚠️ Please select an individual telecaller / agent first.');
      return;
    }

    setIsRecycling(true);
    fetch('/api/contacts/recycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        statuses: selectedDispositions,
        sourceUser: recycleSourceUser,
        sourcePool: recycleSourcePool,
        olderThanDays: Number(recycleCooldownDays),
        targetType: recycleTargetType,
        targetPool: recycleTargetPool,
        targetUser: recycleTargetUser,
        resetStatusTo: 'NEW'
      })
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        showRecycleNotification('✅ ' + data.message);
        fetchContacts();
      } else {
        showRecycleNotification('⚠️ ' + (data.message || 'Failed to reuse leads'));
      }
    })
    .catch(err => {
      console.error(err);
      showRecycleNotification('⚠️ An error occurred while recycling.');
    })
    .finally(() => setIsRecycling(false));
  };

  const handleExecuteReassign = () => {
    const count = getReassignMatchingCount();
    if (count === 0) {
      alert('No matching leads found for user "' + reassignFromUser + '".');
      return;
    }
    const destName = reassignToUser === 'POOL' ? ('"' + reassignTargetPool + '" pool') : ('user "' + reassignToUser + '"');
    if (!window.confirm('Are you sure you want to transfer ' + count + ' leads from "' + reassignFromUser + '" to ' + destName + '?')) {
      return;
    }

    setIsReassigning(true);
    fetch('/api/contacts/reassign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromUser: reassignFromUser,
        toUser: reassignToUser === 'POOL' ? '' : reassignToUser,
        targetPool: reassignTargetPool,
        filterType: reassignLeadType
      })
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        showRecycleNotification('✅ ' + data.message);
        fetchContacts();
      } else {
        alert('Failed to reassign leads: ' + (data.message || 'Unknown error'));
      }
    })
    .catch(err => {
      console.error(err);
      alert('An error occurred while reassigning.');
    })
    .finally(() => setIsReassigning(false));
  };

  const handleSaveLimitsModal = () => {
    setIsProcessing(true);
    fetch('/api/pool-limits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pool_name: editingLimitPool, ...limitFormData })
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        setPoolLimits(prev => ({ ...prev, [editingLimitPool]: limitFormData }));
        setEditingLimitPool(null);
      } else alert('Failed to update rule: ' + data.message);
    })
    .catch(console.error)
    .finally(() => setIsProcessing(false));
  };

  const handleDeleteLimit = (poolName) => {
    if (!window.confirm('Are you sure you want to delete this rule? It will revert to defaults.')) return;
    fetch(`/api/pool-limits/${poolName}`, { method: 'DELETE' })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        const newLimits = { ...poolLimits };
        delete newLimits[poolName];
        setPoolLimits(newLimits);
      }
    })
    .catch(console.error);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
        const filteredData = data.filter(row => row.length > 0 && row.some(cell => cell !== undefined && cell !== null && cell !== ''));

        if (filteredData.length === 0) {
          alert('The file is empty.');
          setIsProcessing(false);
          return;
        }

        setPendingImportData(filteredData);
        setIsProcessing(false);
      } catch (err) {
        console.error('Error parsing file:', err);
        alert('Failed to parse the file. Ensure it is a valid Excel/CSV file.');
        setIsProcessing(false);
      }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const processImport = () => {
    if (!pendingImportData) return;
    setIsProcessing(true);

    const nameCol = parseInt(importMapping.name) - 1;
    const phoneCol = parseInt(importMapping.phone) - 1;
    const locCol = parseInt(importMapping.location) - 1;
    const batchId = 'batch_' + Date.now();
    const dataRows = pendingImportData.length > 1 ? pendingImportData.slice(1) : pendingImportData;

    const importedContacts = dataRows.map((row, index) => {
      const name = !isNaN(nameCol) && row[nameCol] ? String(row[nameCol]).trim() : '';
      const location = !isNaN(locCol) && row[locCol] ? String(row[locCol]).trim() : '';
      let phone = '';
      if (!isNaN(phoneCol) && row[phoneCol] !== undefined && row[phoneCol] !== null && row[phoneCol] !== '') {
        const rawVal = row[phoneCol];
        let rawStr = typeof rawVal === 'number' ? Math.round(rawVal).toString() : String(rawVal).trim();
        const phoneDigits = rawStr.replace(/\D/g, '');
        phone = phoneDigits.length >= 5 ? phoneDigits.slice(-10) : '';
      }
      return {
        id: Date.now() + index,
        name: name || 'NA',
        location: location || 'NA',
        description: '',
        phone,
        pool: importPool,
        batchId
      };
    }).filter(c => c.name || c.phone);

    if (importedContacts.length === 0) {
      alert('Import failed: Could not find any valid leads in the specified columns.');
      setIsProcessing(false);
      return;
    }

    const validPhones = importedContacts.filter(c => c.phone && c.phone !== '');
    if (validPhones.length < importedContacts.length * 0.5) {
      alert(`⚠️ ERROR: Only ${validPhones.length} valid phone numbers found out of ${importedContacts.length} rows! Please verify column mapping.`);
      setIsProcessing(false);
      return;
    }

    fetch('/api/contacts/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(importedContacts)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        setLastImportBatchId(batchId);
        setPendingImportData(null);
        const skippedRows = (result.skipped || []).map(c => ({
          Name: c.name, Phone: c.phone, Location: c.location, Description: c.description, Pool: c.pool
        }));
        if (result.added.length === 0) {
          setDuplicatePopup({ type: 'alldup', skippedRows });
        } else {
          setDuplicatePopup({
            type: (result.skippedCount || 0) > 0 ? 'import' : 'success',
            added: result.added.length,
            skipped: result.skippedCount || 0,
            pool: importPool,
            skippedRows
          });
        }
        fetchContacts();
      }
    })
    .catch(err => {
      console.error('Import error:', err);
      alert('Failed to save imported leads.');
    })
    .finally(() => setIsProcessing(false));
  };

  const parsePastedLeads = (text, targetPool) => {
    if (!text || !text.trim()) return [];
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const seenPhones = new Set();
    const result = [];
    const batchId = 'paste_' + Date.now();

    lines.forEach((line, idx) => {
      if (line.includes(',') || line.includes('\t') || line.includes(';')) {
        const parts = line.split(/[\t,;]+/).map(p => p.trim()).filter(Boolean);
        const phoneParts = parts.filter(p => p.replace(/\D/g, '').length >= 7);
        if (phoneParts.length > 1) {
          phoneParts.forEach((pp, subIdx) => {
            const digits = pp.replace(/\D/g, '');
            const phone = digits.slice(-10);
            if (phone && phone.length >= 7 && !seenPhones.has(phone)) {
              seenPhones.add(phone);
              result.push({
                id: Date.now() + idx * 100 + subIdx,
                name: 'NA',
                phone,
                location: 'NA',
                description: 'Copy-paste import',
                pool: targetPool,
                status: 'NEW',
                batchId
              });
            }
          });
          return;
        }

        const phoneIdx = parts.findIndex(p => p.replace(/\D/g, '').length >= 7);
        if (phoneIdx !== -1) {
          const phone = parts[phoneIdx].replace(/\D/g, '').slice(-10);
          const otherParts = parts.filter((_, i) => i !== phoneIdx);
          const name = otherParts[0] || 'NA';
          const location = otherParts[1] || 'NA';
          if (phone && phone.length >= 7 && !seenPhones.has(phone)) {
            seenPhones.add(phone);
            result.push({
              id: Date.now() + idx,
              name: name || 'NA',
              phone,
              location: location || 'NA',
              description: 'Copy-paste import',
              pool: targetPool,
              status: 'NEW',
              batchId
            });
          }
          return;
        }
      }

      const digits = line.replace(/\D/g, '');
      if (digits.length >= 7) {
        const phone = digits.slice(-10);
        const nonDigits = line.replace(/[\d\s+\-()]/g, '').trim();
        if (phone && !seenPhones.has(phone)) {
          seenPhones.add(phone);
          result.push({
            id: Date.now() + idx,
            name: nonDigits || 'NA',
            phone,
            location: 'NA',
            description: 'Copy-paste import',
            pool: targetPool,
            status: 'NEW',
            batchId
          });
        }
      }
    });

    return result;
  };

  const handlePasteImport = () => {
    const parsed = parsePastedLeads(pasteText, pastePool);
    if (parsed.length === 0) {
      alert('No valid phone numbers found in the pasted text. Please paste phone numbers (at least 7 to 10 digits).');
      return;
    }

    setIsProcessing(true);
    fetch('/api/contacts/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        setLastImportBatchId(parsed[0].batchId);
        setPasteText('');
        const skippedRows = (result.skipped || []).map(c => ({
          Name: c.name, Phone: c.phone, Location: c.location, Description: c.description, Pool: c.pool
        }));
        if (result.added.length === 0) {
          setDuplicatePopup({ type: 'alldup', skippedRows });
        } else {
          setDuplicatePopup({
            type: (result.skippedCount || 0) > 0 ? 'import' : 'success',
            added: result.added.length,
            skipped: result.skippedCount || 0,
            pool: pastePool,
            skippedRows
          });
        }
        showRecycleNotification(`✅ Successfully uploaded ${result.added.length} leads to ${pastePool} POOL!`);
        fetchContacts();
      } else {
        alert('Failed to import pasted leads: ' + (result.message || 'Unknown error'));
      }
    })
    .catch(err => {
      console.error('Error importing pasted leads:', err);
      alert('An error occurred while importing pasted leads.');
    })
    .finally(() => setIsProcessing(false));
  };

  const handleExportPool = () => {
    const poolContacts = contacts.filter(c => c.pool === importPool);
    if (poolContacts.length === 0) {
      alert(`No leads found in ${importPool} to export.`);
      return;
    }
    const ws = XLSX.utils.json_to_sheet(poolContacts);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `${importPool}_Leads_Export.xlsx`);
  };

  const handleExportSpecificPool = (targetPool) => {
    let poolContacts = [];
    if (targetPool === 'UNUSED DATA') {
      poolContacts = safeContacts.filter(c => {
        const stat = c.status ? String(c.status) : '';
        return c.assignedTo && (!stat || stat.trim() === '' || stat.toUpperCase() === 'NEW' || stat.toUpperCase() === 'UNREAD');
      });
    } else {
      poolContacts = safeContacts.filter(c => c.pool === targetPool && (!c.assignedTo || c.assignedTo.trim() === ''));
    }

    if (poolContacts.length === 0) {
      alert(`No leads found in ${targetPool} to export.`);
      return;
    }
    const ws = XLSX.utils.json_to_sheet(poolContacts);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `${targetPool.replace(/\s+/g, '_')}_Leads_Export.xlsx`);
  };

  const handleDeletePool = (targetPool) => {
    if (window.confirm(`🚨 WARNING: Permanently delete ALL leads in ${targetPool}? This cannot be undone!`)) {
      setIsProcessing(true);
      fetch(`/api/contacts/pool/${encodeURIComponent(targetPool)}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          alert(`Successfully deleted ${data.deletedCount} leads from ${targetPool}.`);
          fetchContacts();
        } else {
          alert('Failed to delete leads: ' + (data.error || 'Unknown error'));
        }
      })
      .catch(err => {
        console.error('Delete error:', err);
        alert('An error occurred while deleting.');
      })
      .finally(() => setIsProcessing(false));
    }
  };

  const handleUndoImport = () => {
    if (!lastImportBatchId) return;
    if (window.confirm('Undo your last import? This will delete ONLY the leads you just imported a moment ago.')) {
      setIsProcessing(true);
      fetch(`/api/contacts/batch/${lastImportBatchId}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          alert(`Successfully undid import. ${data.deletedCount} leads deleted.`);
          setLastImportBatchId(null);
          fetchContacts();
        } else alert('Failed to undo import: ' + (data.error || 'Error'));
      })
      .catch(err => {
        console.error('Undo error:', err);
        alert('An error occurred.');
      })
      .finally(() => setIsProcessing(false));
    }
  };

  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const assignedContacts = safeContacts.filter(c => c.assignedTo && c.assignedTo.trim() !== '');
  const totalGetData = assignedContacts.length;
  const unusedData = assignedContacts.filter(c => {
    const stat = c.status ? String(c.status) : '';
    return (!stat || stat.trim() === '' || stat.toUpperCase() === 'NEW' || stat.toUpperCase() === 'UNREAD');
  }).length;
  const usedData = assignedContacts.filter(c => {
    const stat = c.status ? String(c.status) : '';
    return (stat && stat.trim() !== '' && stat.toUpperCase() !== 'NEW' && stat.toUpperCase() !== 'UNREAD');
  }).length;

  const handleExportTotalGetData = () => {
    if (assignedContacts.length === 0) return alert('No assigned data available.');
    const ws = XLSX.utils.json_to_sheet(assignedContacts);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Total Assigned Data');
    XLSX.writeFile(wb, 'Total_Assigned_Data_Export.xlsx');
  };

  const handleExportUsedData = () => {
    const list = assignedContacts.filter(c => {
      const stat = c.status ? String(c.status) : '';
      return (stat && stat.trim() !== '' && stat.toUpperCase() !== 'NEW' && stat.toUpperCase() !== 'UNREAD');
    });
    if (list.length === 0) return alert('No used data available.');
    const ws = XLSX.utils.json_to_sheet(list);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Used Data');
    XLSX.writeFile(wb, 'Used_Data_Export.xlsx');
  };

  const handleExportUnusedData = () => {
    const list = assignedContacts.filter(c => {
      const stat = c.status ? String(c.status) : '';
      return (!stat || stat.trim() === '' || stat.toUpperCase() === 'NEW' || stat.toUpperCase() === 'UNREAD');
    });
    if (list.length === 0) return alert('No unused data available.');
    const ws = XLSX.utils.json_to_sheet(list);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Unused Data');
    XLSX.writeFile(wb, 'Unused_Data_Export.xlsx');
  };

  const counts = getDispositionsCounts();
  const totalReusable = counts.npc + counts.callback + counts.switchOffBusy;

  return (
    <>
    {/* Global File Input for Leads Upload (Always mounted) */}
    <input 
      type="file" 
      ref={fileInputRef} 
      onChange={handleFileUpload} 
      accept=".xlsx, .xls, .csv" 
      style={{ display: 'none' }} 
    />
    <div style={{ padding: '36px 20px', animation: 'fadeIn 0.3s ease', maxWidth: '960px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div style={{ display: 'inline-flex', background: 'rgba(16, 186, 131, 0.1)', padding: '24px', borderRadius: '24px', marginBottom: '16px' }}>
          <Database size={48} style={{ color: '#13b782' }} />
        </div>
        <h1 style={{ fontSize: '22px', fontWeight: '900', letterSpacing: '1.5px', color: 'var(--text-primary)', margin: '0 0 6px', textTransform: 'uppercase' }}>
          LEADS MANAGEMENT
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          Central Control for Lead Pools, Disposition Recycling (NPC / Call Back), User Reassignment & Import Protocols
        </p>
      </div>

      {/* Top Metrics Cards */}
      <div style={{ display: 'flex', gap: '20px', marginBottom: '28px', flexWrap: 'wrap' }}>
        {/* TOTAL GET DATA */}
        <div style={{ flex: 1, minWidth: '220px', padding: '24px 20px', borderRadius: '14px', border: '1px solid rgba(59, 130, 246, 0.25)', textAlign: 'center', background: 'var(--bg-primary)', boxShadow: '0 2px 10px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '1px', color: 'var(--text-secondary)', marginBottom: '10px' }}>TOTAL GET DATA</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#3b82f6', marginBottom: '14px' }}>{totalGetData}</div>
          <button 
            type="button"
            onClick={handleExportTotalGetData}
            style={{
              padding: '7px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(59, 130, 246, 0.4)',
              background: 'rgba(59, 130, 246, 0.1)',
              color: '#3b82f6',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s'
            }}
          >
            <Download size={13} /> EXPORT
          </button>
        </div>

        {/* USED DATA */}
        <div style={{ flex: 1, minWidth: '220px', padding: '24px 20px', borderRadius: '14px', border: '1px solid rgba(19, 183, 130, 0.25)', textAlign: 'center', background: 'var(--bg-primary)', boxShadow: '0 2px 10px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '1px', color: 'var(--text-secondary)', marginBottom: '10px' }}>USED DATA</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#13b782', marginBottom: '14px' }}>{usedData}</div>
          <button 
            type="button"
            onClick={handleExportUsedData}
            style={{
              padding: '7px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(19, 183, 130, 0.4)',
              background: 'rgba(19, 183, 130, 0.1)',
              color: '#13b782',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s'
            }}
          >
            <Download size={13} /> EXPORT
          </button>
        </div>

        {/* UNUSED DATA */}
        <div style={{ flex: 1, minWidth: '220px', padding: '24px 20px', borderRadius: '14px', border: '1px solid rgba(245, 158, 11, 0.25)', textAlign: 'center', background: 'var(--bg-primary)', boxShadow: '0 2px 10px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '1px', color: 'var(--text-secondary)', marginBottom: '10px' }}>UNUSED DATA</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#f59e0b', marginBottom: '14px' }}>{unusedData}</div>
          <button 
            type="button"
            onClick={handleExportUnusedData}
            style={{
              padding: '7px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              background: 'rgba(245, 158, 11, 0.1)',
              color: '#f59e0b',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s'
            }}
          >
            <Download size={13} /> EXPORT
          </button>
        </div>
      </div>

      {/* Leads Management Navigation Pill Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '32px', flexWrap: 'wrap', justifyContent: 'center', background: 'var(--bg-secondary)', padding: '6px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
        <button
          type="button"
          onClick={() => setActiveSection('recycle')}
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeSection === 'recycle' ? '1px solid #10b981' : '1px solid transparent',
            background: activeSection === 'recycle' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeSection === 'recycle' ? '#10b981' : 'var(--text-secondary)',
            fontWeight: '800',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <RotateCcw size={15} />
          <span>RECYCLE & REUSE LEADS</span>
          {totalReusable > 0 && (
            <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.3)', color: '#10b981', fontWeight: 'bold' }}>
              {totalReusable}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('quotas')}
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeSection === 'quotas' ? '1px solid #6366f1' : '1px solid transparent',
            background: activeSection === 'quotas' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
            color: activeSection === 'quotas' ? '#6366f1' : 'var(--text-secondary)',
            fontWeight: '800',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <Sliders size={15} />
          <span>POOL LIMITS & RULES</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('import')}
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeSection === 'import' ? '1px solid #0f766e' : '1px solid transparent',
            background: activeSection === 'import' ? 'rgba(15, 118, 110, 0.15)' : 'transparent',
            color: activeSection === 'import' ? '#0f766e' : 'var(--text-secondary)',
            fontWeight: '800',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <Upload size={15} />
          <span>IMPORT & EXPORT</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('purge')}
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeSection === 'purge' ? '1px solid #ef4444' : '1px solid transparent',
            background: activeSection === 'purge' ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: activeSection === 'purge' ? '#ef4444' : 'var(--text-secondary)',
            fontWeight: '800',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <Trash2 size={15} />
          <span>SYSTEM PURGE</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('all')}
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeSection === 'all' ? '1px solid var(--accent-color)' : '1px solid transparent',
            background: activeSection === 'all' ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
            color: activeSection === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: '800',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <Eye size={15} />
          <span>VIEW ALL SECTIONS</span>
        </button>
      </div>

      {recycleToast && (
        <div style={{ padding: '12px 18px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid #10b981', color: '#10b981', fontWeight: 'bold', fontSize: '13px', marginBottom: '24px', textAlign: 'center' }}>
          {recycleToast}
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 1: DATA RECYCLING & REASSIGNMENT (REUSE LEADS)   */}
      {/* ========================================================= */}
      {(activeSection === 'recycle' || activeSection === 'all') && (
        <div style={{ marginBottom: '48px' }}>
          {/* Main Card Container */}
          <div style={{ background: 'var(--bg-secondary)', borderRadius: '20px', border: '1px solid var(--border-color)', padding: '28px', boxShadow: '0 8px 30px rgba(0,0,0,0.15)' }}>
            
            {/* Title Header */}
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(19, 183, 130, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#13b782' }}>
                  <RotateCcw size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-primary)', margin: 0, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                    REUSE & MOVE LEADS
                  </h2>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                    Reuse leads with dispositions (NPC, Not Interested, Call Cut, Voice Mail) and put them into pools or assign directly.
                  </p>
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-primary)', borderRadius: '14px', border: '1px solid var(--border-color)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

              {/* 1. SELECT DISPOSITIONS */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '900', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    1. Select Dispositions to Reuse:
                  </label>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button 
                      type="button"
                      onClick={() => setSelectedDispositions(['NPC', 'NOT INTERESTED', 'CALL CUT', 'VOICE MAIL'])}
                      style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '6px', background: 'rgba(19, 183, 130, 0.15)', border: '1px solid #13b782', color: '#13b782', fontWeight: '800', cursor: 'pointer' }}
                    >
                      ⚡ NPC + Not Interested + Call Cut + Voice Mail
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSelectedDispositions(['NPC', 'NOT INTERESTED', 'CALL CUT', 'VOICE MAIL', 'CALL BACK', 'SWITCH OFF', 'BUSY TONE', 'NOT REACHABLE', 'UNREAD'])}
                      style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Select All
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSelectedDispositions([])}
                      style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', background: 'transparent', border: 'none', color: '#ef4444', fontWeight: '800', cursor: 'pointer' }}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {[
                    { id: 'NPC', label: 'NPC', color: '#f59e0b' },
                    { id: 'NOT INTERESTED', label: 'NOT INTERESTED', color: '#ef4444' },
                    { id: 'CALL CUT', label: 'CALL CUT', color: '#64748b' },
                    { id: 'VOICE MAIL', label: 'VOICE MAIL', color: '#14b8a6' },
                    { id: 'CALL BACK', label: 'CALL BACK', color: '#3b82f6' },
                    { id: 'SWITCH OFF', label: 'SWITCH OFF', color: '#a855f7' },
                    { id: 'BUSY TONE', label: 'BUSY TONE', color: '#ec4899' },
                    { id: 'NOT REACHABLE', label: 'NOT REACHABLE', color: '#f43f5e' },
                    { id: 'UNREAD', label: 'UNREAD', color: '#10b981' }
                  ].map(item => {
                    const isSelected = selectedDispositions.includes(item.id);
                    const countForThis = getCountForDisposition(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedDispositions(prev => 
                            prev.includes(item.id) ? prev.filter(x => x !== item.id) : [...prev, item.id]
                          );
                        }}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: isSelected ? ('2px solid ' + item.color) : '1px solid var(--border-color)',
                          background: isSelected ? (item.color + '22') : 'var(--bg-secondary)',
                          color: isSelected ? item.color : 'var(--text-secondary)',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'all 0.15s'
                        }}
                      >
                        <span>{isSelected ? '✓' : '+'}</span>
                        <span>{item.label}</span>
                        <span style={{
                          fontSize: '11px',
                          padding: '1px 6px',
                          borderRadius: '10px',
                          background: countForThis > 0 ? (item.color + '33') : 'rgba(255,255,255,0.08)',
                          color: countForThis > 0 ? item.color : 'var(--text-secondary)',
                          fontWeight: '900'
                        }}>
                          {countForThis}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. DESTINATION: FRESH, NINJA, DIGITAL, PRIME, POTENTIAL, INDIVIDUAL */}
              <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '900', color: 'var(--text-primary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  2. Put Reusable Leads Into:
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {[
                    { type: 'POOL', id: 'FRESH', label: 'FRESH POOL', color: '#13b782' },
                    { type: 'POOL', id: 'NINJA', label: 'NINJA POOL', color: '#6366f1' },
                    { type: 'POOL', id: 'DIGITAL', label: 'DIGITAL POOL', color: '#0ea5e9' },
                    { type: 'POOL', id: 'PRIME', label: 'PRIME POOL', color: '#8b5cf6' },
                    { type: 'POOL', id: 'POTENTIAL', label: 'POTENTIAL POOL', color: '#f59e0b' },
                    { type: 'INDIVIDUAL', id: 'INDIVIDUAL', label: '👤 INDIVIDUAL', color: '#ec4899' }
                  ].map(dest => {
                    const isSelected = dest.type === 'POOL' 
                      ? (recycleTargetType === 'POOL' && recycleTargetPool === dest.id)
                      : (recycleTargetType === 'INDIVIDUAL');
                    const poolCount = dest.type === 'POOL' ? getPoolCount(dest.id) : null;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => {
                          if (dest.type === 'POOL') {
                            setRecycleTargetType('POOL');
                            setRecycleTargetPool(dest.id);
                          } else {
                            setRecycleTargetType('INDIVIDUAL');
                          }
                        }}
                        style={{
                          padding: '12px 8px',
                          borderRadius: '10px',
                          border: isSelected ? (`2px solid ${dest.color}`) : '1px solid var(--border-color)',
                          background: isSelected ? (`${dest.color}22`) : 'var(--bg-secondary)',
                          color: isSelected ? dest.color : 'var(--text-primary)',
                          fontWeight: '900',
                          fontSize: '12px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <span>{dest.label}</span>
                        {poolCount !== null && (
                          <span style={{
                            fontSize: '11px',
                            padding: '1px 7px',
                            borderRadius: '10px',
                            background: isSelected ? dest.color : 'rgba(255,255,255,0.08)',
                            color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                            fontWeight: '800'
                          }}>
                            {poolCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {recycleTargetType === 'INDIVIDUAL' && (
                  <div style={{ marginTop: '12px' }}>
                    <select
                      value={recycleTargetUser}
                      onChange={e => setRecycleTargetUser(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #ec4899',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '13px',
                        fontWeight: '800'
                      }}
                    >
                      <option value="">-- Choose Individual Telecaller / Agent --</option>
                      {usersList.map(u => (
                        <option key={u.username || u.number} value={u.username || u.number}>
                          👤 {u.name || u.username} ({u.username}) - {u.status || 'Agent'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 3. FILTER LEADS BY AGE / DAYS */}
              <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '900', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={14} style={{ color: '#13b782' }} />
                    3. Filter Leads by Age / Days (Cooling Period):
                  </label>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>
                    Active Filter: <strong style={{ color: '#13b782' }}>{recycleCooldownDays === 0 ? 'All Days (Immediate)' : `${recycleCooldownDays}+ Days Old`}</strong>
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {[
                    { label: 'ALL DAYS', days: 0 },
                    { label: '1+ DAYS', days: 1 },
                    { label: '3+ DAYS', days: 3 },
                    { label: '7+ DAYS', days: 7 },
                    { label: '15+ DAYS', days: 15 },
                    { label: '30+ DAYS', days: 30 }
                  ].map(item => {
                    const isSelected = recycleCooldownDays === item.days;
                    return (
                      <button
                        key={item.days}
                        type="button"
                        onClick={() => setRecycleCooldownDays(item.days)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #13b782' : '1px solid var(--border-color)',
                          background: isSelected ? 'rgba(19, 183, 130, 0.15)' : 'var(--bg-secondary)',
                          color: isSelected ? '#13b782' : 'var(--text-primary)',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. FOOTER: MATCH COUNT, TOTAL COUNT & ACTION BUTTONS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '900', color: getRecycleMatchingCount() > 0 ? '#13b782' : 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <RotateCcw size={15} style={{ color: getRecycleMatchingCount() > 0 ? '#13b782' : '#3b82f6' }} />
                    <span>
                      Found <strong style={{ color: getRecycleMatchingCount() > 0 ? '#13b782' : '#3b82f6', fontSize: '15px' }}>{getRecycleMatchingCount()}</strong> lead(s) ready to reuse
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>
                    Total CRM Leads: <strong style={{ color: 'var(--text-primary)' }}>{contacts.length}</strong>
                    {recycleTargetType === 'POOL' && (
                      <span> • Destination: <strong style={{ color: '#13b782' }}>{recycleTargetPool} POOL</strong> ({getPoolCount(recycleTargetPool)} unassigned)</span>
                    )}
                    {recycleCooldownDays > 0 && (
                      <span> • Filter: <strong style={{ color: '#f59e0b' }}>{recycleCooldownDays}+ days old</strong></span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExecuteRecycle}
                  disabled={isRecycling}
                  style={{
                    padding: '12px 26px',
                    borderRadius: '8px',
                    background: isRecycling ? 'rgba(19, 183, 130, 0.6)' : '#13b782',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: '900',
                    fontSize: '13px',
                    letterSpacing: '0.5px',
                    cursor: isRecycling ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 16px rgba(19, 183, 130, 0.4)'
                  }}
                >
                  <RotateCcw size={16} />
                  <span>
                    {isRecycling 
                      ? 'MOVING LEADS...' 
                      : (getRecycleMatchingCount() > 0 ? `REUSE ${getRecycleMatchingCount()} LEADS NOW` : 'REUSE LEADS NOW')}
                  </span>
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 2: POOL LIMITS & FETCH RULES (QUOTAS)            */}
      {/* ========================================================= */}
      {(activeSection === 'quotas' || activeSection === 'all') && (
        <div style={{ marginBottom: '48px' }}>
          <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: '#6366f1', marginBottom: '8px', textTransform: 'uppercase' }}>
            LEAD SOURCES & POOL LIMITS (FETCH RATIOS)
          </div>
          <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Configure batch fetch sizes, daily quotas, unread limits, and view recycled lead inventory for each pool.
          </p>

          {/* Pool Breakdown Cards */}
          <div style={{ display: 'flex', gap: '14px', marginBottom: '24px', flexWrap: 'wrap' }}>
            {pools.map(pool => (
              <div key={pool} style={{ flex: 1, padding: '18px 14px', borderRadius: '12px', border: '1px solid var(--border-color)', textAlign: 'center', background: 'var(--bg-surface)', minWidth: '120px' }}>
                <div style={{ fontSize: '10px', fontWeight: '800', letterSpacing: '1px', color: 'var(--text-secondary)', marginBottom: '8px' }}>{pool}</div>
                <div style={{ fontSize: '22px', fontWeight: '900', color: 'var(--text-primary)', marginBottom: '12px' }}>
                  {pool === 'UNUSED DATA' 
                    ? unusedData
                    : safeContacts.filter(c => c.pool === pool && (!c.assignedTo || c.assignedTo.trim() === '')).length}
                </div>
                <button 
                  type="button"
                  onClick={() => handleExportSpecificPool(pool)}
                  style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(59, 130, 246, 0.3)', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  title={`Export ${pool} Data`}
                >
                  <Download size={11} /> EXPORT
                </button>
              </div>
            ))}
          </div>

          {/* Rules Table */}
          <div style={{ background: 'var(--bg-secondary)', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)', overflowX: 'auto', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px', color: 'var(--text-primary)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-color)' }}>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)' }}>Lead Source</th>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)' }}>Fetching Ratio</th>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)' }}>Unread Limit</th>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)' }}>Available Leads</th>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)' }}>Recycled Inventory</th>
                  <th style={{ padding: '16px 20px', fontWeight: '700', color: 'var(--text-secondary)', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {['FRESH', 'POTENTIAL', 'PRIME', 'NINJA', 'DIGITAL'].map((poolName, idx) => {
                  const rule = poolLimits[poolName] || { batch_size: 10, max_total: 600, max_unread: 10 };
                  const availableCount = getPoolCount(poolName);
                  const recycledCount = getRecycledPoolCount(poolName);
                  return (
                    <tr key={poolName} style={{ borderBottom: idx !== 4 ? '1px solid var(--border-color)' : 'none' }}>
                      <td style={{ padding: '16px 20px', fontWeight: '700', color: '#6366f1' }}>{poolName} POOL</td>
                      <td style={{ padding: '16px 20px', fontFamily: 'monospace', fontSize: '14px', color: 'var(--text-primary)' }}>
                        <span style={{ color: '#3b82f6' }}>{rule.batch_size}</span> : <span style={{ color: '#8b5cf6' }}>{rule.max_total}</span>
                      </td>
                      <td style={{ padding: '16px 20px', color: '#f43f5e', fontWeight: '600' }}>{rule.max_unread}</td>
                      <td style={{ padding: '16px 20px', fontWeight: '600', color: availableCount > 0 ? '#10b981' : 'var(--text-secondary)' }}>
                        {availableCount}
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        {recycledCount > 0 ? (
                          <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(234, 88, 12, 0.15)', color: '#fb923c', border: '1px solid rgba(234, 88, 12, 0.3)', fontWeight: 'bold' }}>
                            🔄 {recycledCount} Recycled
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>0</span>
                        )}
                      </td>
                      <td style={{ padding: '16px 20px', display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button 
                          type="button"
                          onClick={() => { setEditingLimitPool(poolName); setLimitFormData({ batch_size: rule.batch_size, max_total: rule.max_total, max_unread: rule.max_unread }); }}
                          style={{ padding: '6px 14px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}>
                          EDIT RULE
                        </button>
                        <button 
                          type="button"
                          onClick={() => { setRecycleTargetPool(poolName); setActiveSection('recycle'); }}
                          style={{ padding: '6px 14px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <RotateCcw size={12} /> RECYCLE INTO POOL
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 3: DATA IMPORT & EXPORT PROTOCOLS                */}
      {/* ========================================================= */}
      {(activeSection === 'import' || activeSection === 'all') && (
        <div style={{ marginBottom: '48px' }}>
          <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: '#0f766e', marginBottom: '8px', textTransform: 'uppercase' }}>
            DATA IMPORT & EXPORT PROTOCOLS
          </div>
          <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Upload leads by copy-pasting numbers directly or importing an Excel/CSV file with duplicate detection.
          </p>

          {/* Import Method Toggle Pills */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setImportMethod('paste')}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: importMethod === 'paste' ? '1px solid #13b782' : '1px solid var(--border-color)',
                background: importMethod === 'paste' ? 'rgba(19, 183, 130, 0.15)' : 'var(--bg-secondary)',
                color: importMethod === 'paste' ? '#13b782' : 'var(--text-secondary)',
                fontWeight: '800',
                fontSize: '12px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.15s'
              }}
            >
              <Clipboard size={15} />
              <span>COPY & PASTE NUMBERS</span>
            </button>

            <button
              type="button"
              onClick={() => setImportMethod('file')}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: importMethod === 'file' ? '1px solid #0f766e' : '1px solid var(--border-color)',
                background: importMethod === 'file' ? 'rgba(15, 118, 110, 0.15)' : 'var(--bg-secondary)',
                color: importMethod === 'file' ? '#0f766e' : 'var(--text-secondary)',
                fontWeight: '800',
                fontSize: '12px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.15s'
              }}
            >
              <Upload size={15} />
              <span>EXCEL / CSV FILE UPLOAD</span>
            </button>
          </div>

          {importMethod === 'paste' ? (
            /* COPY & PASTE UPLOAD CARD */
            <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '24px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
              {/* 1. SELECT DESTINATION POOL */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '900', color: 'var(--text-primary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  1. Select Destination Pool:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {[
                    { id: 'FRESH', label: 'FRESH POOL', color: '#13b782' },
                    { id: 'NINJA', label: 'NINJA POOL', color: '#6366f1' },
                    { id: 'DIGITAL', label: 'DIGITAL POOL', color: '#0ea5e9' },
                    { id: 'PRIME', label: 'PRIME POOL', color: '#8b5cf6' },
                    { id: 'POTENTIAL', label: 'POTENTIAL POOL', color: '#f59e0b' }
                  ].map(pool => {
                    const isSelected = pastePool === pool.id;
                    const poolCount = getPoolCount(pool.id);
                    return (
                      <button
                        key={pool.id}
                        type="button"
                        onClick={() => setPastePool(pool.id)}
                        style={{
                          padding: '12px 10px',
                          borderRadius: '10px',
                          border: isSelected ? (`2px solid ${pool.color}`) : '1px solid var(--border-color)',
                          background: isSelected ? (`${pool.color}22`) : 'var(--bg-primary)',
                          color: isSelected ? pool.color : 'var(--text-primary)',
                          fontWeight: '900',
                          fontSize: '12px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          transition: 'all 0.15s'
                        }}
                      >
                        <span>{pool.label}</span>
                        <span style={{
                          fontSize: '11px',
                          padding: '1px 6px',
                          borderRadius: '10px',
                          background: isSelected ? pool.color : 'rgba(255,255,255,0.08)',
                          color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                          fontWeight: '800'
                        }}>
                          {poolCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. PASTE NUMBERS */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '900', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    2. Paste Phone Numbers / Leads:
                  </label>
                  {pasteText && (
                    <button
                      type="button"
                      onClick={() => setPasteText('')}
                      style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: '700' }}
                    >
                      Clear Box
                    </button>
                  )}
                </div>

                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"Paste phone numbers here (one per line, comma-separated, or Excel copy-paste)...\nName will default to 'NA' automatically.\n\nExample:\n9876543210\n9876543211\n9876543212"}
                  rows={7}
                  style={{
                    width: '100%',
                    padding: '14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                    lineHeight: '1.5',
                    resize: 'vertical',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* ACTION BAR */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: parsePastedLeads(pasteText, pastePool).length > 0 ? '#13b782' : 'var(--text-secondary)' }}>
                  📋 Detected <strong style={{ color: parsePastedLeads(pasteText, pastePool).length > 0 ? '#13b782' : 'inherit', fontSize: '15px' }}>{parsePastedLeads(pasteText, pastePool).length}</strong> valid lead(s) for <strong style={{ color: '#13b782' }}>{pastePool} POOL</strong>
                </div>

                <button
                  type="button"
                  onClick={handlePasteImport}
                  disabled={isProcessing || parsePastedLeads(pasteText, pastePool).length === 0}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '8px',
                    background: parsePastedLeads(pasteText, pastePool).length > 0 ? '#13b782' : 'rgba(255,255,255,0.08)',
                    color: parsePastedLeads(pasteText, pastePool).length > 0 ? '#ffffff' : 'var(--text-secondary)',
                    border: 'none',
                    fontWeight: '900',
                    fontSize: '12px',
                    letterSpacing: '0.5px',
                    cursor: parsePastedLeads(pasteText, pastePool).length > 0 ? 'pointer' : 'not-allowed',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.2s',
                    boxShadow: parsePastedLeads(pasteText, pastePool).length > 0 ? '0 4px 16px rgba(19, 183, 130, 0.4)' : 'none'
                  }}
                >
                  <Clipboard size={15} />
                  <span>{isProcessing ? 'UPLOADING LEADS...' : `UPLOAD ${parsePastedLeads(pasteText, pastePool).length} LEADS TO ${pastePool} POOL`}</span>
                </button>
              </div>
            </div>
          ) : (
            /* EXCEL / CSV FILE UPLOAD CARD */
            <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '24px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <select 
                  value={importPool} 
                  onChange={(e) => setImportPool(e.target.value)}
                  className="form-input"
                  style={{ width: '220px', padding: '0 16px', height: '48px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', fontSize: '0.9rem', fontWeight: 'bold' }}
                >
                  {pools.filter(p => p !== 'UNUSED DATA').map(pool => (
                    <option key={pool} value={pool}>{pool}</option>
                  ))}
                </select>
                
                <button 
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                  style={{ height: '48px', padding: '0 24px', borderRadius: '8px', border: '1px solid #0f766e', display: 'flex', alignItems: 'center', gap: '8px', color: '#0f766e', fontWeight: '800', background: 'rgba(15, 118, 110, 0.1)', cursor: 'pointer', fontSize: '0.8rem', letterSpacing: '1px' }}
                >
                  <Upload size={16} /> UPLOAD LEADS DATA
                </button>

                <button 
                  type="button"
                  onClick={handleExportPool}
                  disabled={isProcessing}
                  style={{ height: '48px', padding: '0 24px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.3)', display: 'flex', alignItems: 'center', gap: '8px', color: '#3b82f6', fontWeight: '800', background: 'rgba(59, 130, 246, 0.05)', cursor: 'pointer', fontSize: '0.8rem', letterSpacing: '1px' }}
                >
                  <Download size={16} /> EXPORT {importPool} LEADS
                </button>

                {lastImportBatchId && (
                  <button 
                    type="button"
                    onClick={handleUndoImport}
                    disabled={isProcessing}
                    style={{ height: '48px', padding: '0 24px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.3)', display: 'flex', alignItems: 'center', gap: '8px', color: '#f59e0b', fontWeight: '800', background: 'rgba(245, 158, 11, 0.05)', cursor: 'pointer', fontSize: '0.8rem', letterSpacing: '1px' }}
                  >
                    <AlertTriangle size={16} /> UNDO LAST IMPORT
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 4: SYSTEM PURGE PROTOCOLS                        */}
      {/* ========================================================= */}
      {(activeSection === 'purge' || activeSection === 'all') && (
        <div style={{ marginBottom: '32px' }}>
          <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: '#ef4444', marginBottom: '8px', textTransform: 'uppercase' }}>
            SYSTEM PURGE PROTOCOLS
          </div>
          <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Permanently delete leads in a specific pool. Use with caution.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
            {pools.map(pool => {
              const count = pool === 'UNUSED DATA'
                ? unusedData
                : safeContacts.filter(c => c.pool === pool).length;
              
              return (
                <button 
                  key={pool} 
                  type="button"
                  onClick={() => handleDeletePool(pool)} 
                  disabled={isProcessing}
                  style={{ padding: '18px 22px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)', background: 'rgba(239, 68, 68, 0.05)', color: '#ef4444', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', minWidth: '130px', cursor: 'pointer', transition: 'all 0.2s' }}
                >
                  <Trash2 size={18} />
                  <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '1px' }}>{pool}</span>
                  <span style={{ fontSize: '13px', fontWeight: '900', opacity: 0.85 }}>({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

    </div>

    {/* ===== EDIT RULE MODAL ===== */}
    {editingLimitPool && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
        <div style={{ background: 'var(--bg-secondary)', padding: '28px', borderRadius: '16px', width: '420px', border: '1px solid var(--border-color)', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
          <h3 style={{ marginTop: 0, marginBottom: '20px', color: 'var(--text-primary)', fontSize: '18px', fontWeight: 'bold' }}>
            Edit Rule for {editingLimitPool} POOL
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Fetch Batch Size (Leads Per Claim)
              </label>
              <input 
                type="number" 
                value={limitFormData.batch_size} 
                onChange={e => setLimitFormData({ ...limitFormData, batch_size: parseInt(e.target.value) || 0 })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Max Total Leads (Quota Per User)
              </label>
              <input 
                type="number" 
                value={limitFormData.max_total} 
                onChange={e => setLimitFormData({ ...limitFormData, max_total: parseInt(e.target.value) || 0 })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Unread Limit
              </label>
              <input 
                type="number" 
                value={limitFormData.max_unread} 
                onChange={e => setLimitFormData({ ...limitFormData, max_unread: parseInt(e.target.value) || 0 })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button 
              type="button"
              onClick={() => setEditingLimitPool(null)} 
              style={{ padding: '10px 20px', borderRadius: '8px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}
            >
              Cancel
            </button>
            <button 
              type="button"
              onClick={handleSaveLimitsModal} 
              disabled={isProcessing} 
              style={{ padding: '10px 20px', borderRadius: '8px', background: '#3b82f6', color: 'white', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: isProcessing ? 0.7 : 1 }}
            >
              Save Rule
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ===== PENDING IMPORT MAPPING POPUP ===== */}
    {pendingImportData && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
        <div style={{ background: 'var(--bg-secondary)', padding: '28px', borderRadius: '16px', width: '420px', border: '1px solid var(--border-color)', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
          <h3 style={{ marginTop: 0, marginBottom: '20px', color: 'var(--text-primary)', fontSize: '18px', fontWeight: 'bold' }}>
            Map Columns
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Type the column number (1, 2, 3...) for each field based on your Excel file.
          </p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Name Column Number
              </label>
              <input 
                type="number" 
                min="1"
                value={importMapping.name} 
                onChange={e => setImportMapping({ ...importMapping, name: e.target.value })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Phone Number Column Number
              </label>
              <input 
                type="number" 
                min="1"
                value={importMapping.phone} 
                onChange={e => setImportMapping({ ...importMapping, phone: e.target.value })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                Location Column Number (Optional)
              </label>
              <input 
                type="number" 
                min="1"
                value={importMapping.location} 
                onChange={e => setImportMapping({ ...importMapping, location: e.target.value })} 
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} 
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button 
              type="button"
              onClick={() => { setPendingImportData(null); setIsProcessing(false); }} 
              style={{ padding: '10px 20px', borderRadius: '8px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}
            >
              Cancel
            </button>
            <button 
              type="button"
              onClick={processImport} 
              disabled={isProcessing} 
              style={{ padding: '10px 20px', borderRadius: '8px', background: '#0f766e', color: 'white', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: isProcessing ? 0.7 : 1 }}
            >
              Confirm Import
            </button>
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
          border: `1px solid ${duplicatePopup.type === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`,
          borderRadius: '20px', padding: '40px 36px', maxWidth: '440px', width: '90%',
          boxShadow: '0 25px 60px rgba(0,0,0,0.6)', textAlign: 'center', fontFamily: 'inherit'
        }}>
          <div style={{
            width: '72px', height: '72px', borderRadius: '50%',
            background: duplicatePopup.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
            border: `2px solid ${duplicatePopup.type === 'success' ? '#10b981' : '#ef4444'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', fontSize: '32px'
          }}>
            {duplicatePopup.type === 'success' ? '✅' : '⚠️'}
          </div>
          <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: duplicatePopup.type === 'success' ? '#10b981' : '#ef4444', marginBottom: '12px' }}>
            {duplicatePopup.type === 'success' ? '✓ IMPORT SUCCESSFUL' : '⚡ DUPLICATE NUMBERS FOUND'}
          </div>

          {duplicatePopup.type === 'alldup' && (
            <>
              <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>All Numbers Are Duplicates</h2>
              <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.6', margin: '0 0 28px' }}>
                Every number in this file already exists in the CRM.<br />
                <strong style={{ color: '#ef4444' }}>{duplicatePopup.skippedRows?.length || 0}</strong> duplicate numbers found.<br />
                <strong style={{ color: '#f59e0b' }}>No new leads were imported.</strong>
              </p>
            </>
          )}

          {duplicatePopup.type === 'import' && (
            <>
              <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>Import Completed</h2>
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
              <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 8px' }}>
                <strong style={{ color: '#f1f5f9' }}>{duplicatePopup.added}</strong> leads added to <strong style={{ color: '#10b981' }}>{duplicatePopup.pool}</strong>.
              </p>
              <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 24px' }}>
                <strong style={{ color: '#ef4444' }}>{duplicatePopup.skipped}</strong> duplicate numbers found.
              </p>
            </>
          )}

          {duplicatePopup.type === 'success' && (
            <>
              <h2 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: '700', margin: '0 0 12px' }}>All Leads Imported!</h2>
              <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.6', margin: '0 0 28px' }}>
                <strong style={{ color: '#10b981' }}>{duplicatePopup.added}</strong> leads added to <strong style={{ color: '#f1f5f9' }}>{duplicatePopup.pool}</strong>. No duplicates.
              </p>
            </>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(duplicatePopup.type === 'import' || duplicatePopup.type === 'alldup') && duplicatePopup.skippedRows && duplicatePopup.skippedRows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const ws = XLSX.utils.json_to_sheet(duplicatePopup.skippedRows);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Duplicate Leads');
                  XLSX.writeFile(wb, `Duplicate_Leads_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
                }}
                style={{
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  color: '#fff', border: 'none', borderRadius: '10px', padding: '14px 48px',
                  fontSize: '12px', fontWeight: '800', letterSpacing: '1.5px', cursor: 'pointer', width: '100%',
                  boxShadow: '0 4px 20px rgba(245,158,11,0.4)'
                }}
              >
                📥 DOWNLOAD DUPLICATE EXCEL
              </button>
            )}
            <button
              type="button"
              onClick={() => setDuplicatePopup(null)}
              style={{
                background: duplicatePopup.type === 'success' ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #475569, #334155)',
                color: '#fff', border: 'none', borderRadius: '10px', padding: '14px 48px',
                fontSize: '12px', fontWeight: '800', letterSpacing: '1.5px', cursor: 'pointer', width: '100%',
                boxShadow: duplicatePopup.type === 'success' ? '0 4px 20px rgba(16,185,129,0.4)' : '0 4px 20px rgba(0,0,0,0.3)'
              }}
            >
              DISMISS
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
};

export default SettingsLeads;
