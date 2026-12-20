import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Plus, Search, Calendar, List, LayoutGrid, Edit, Trash2, CheckCircle, XCircle } from 'lucide-react';
import CreateSalesOrderModal from '../components/CreateSalesOrderModal';
import Pagination from '../components/Pagination';
import * as XLSX from 'xlsx';
import sipService from '../services/sipService';
import '../pages/Contacts.css';

const SalesOrder = () => {
  const [showModal, setShowModal] = useState(false);
  const [salesOrders, setSalesOrders] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [tabFilter, setTabFilter] = useState('PENDING');
  const [viewMode, setViewMode] = useState('list'); // list or grid
  const [editData, setEditData] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [tabFilter, searchTerm, fromDate, toDate]);

  const location = useLocation();
  const navigate = useNavigate();

  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const username = currentUser ? currentUser.username : 'unknown';
  const statusStr = (currentUser?.status || currentUser?.role || '').toUpperCase();
  const isAdmin = statusStr === 'ADMIN' || statusStr.includes('HR') || (currentUser?.username || '').toLowerCase() === 'admin';

  const [systemRoles, setSystemRoles] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('systemRoles') || '[]');
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    fetch('/api/roles')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setSystemRoles(data);
          localStorage.setItem('systemRoles', JSON.stringify(data));
        }
      })
      .catch(() => {});
  }, []);

  const matchedUserRole = currentUser ? (currentUser.role || currentUser.status) : null;
  const roleData = systemRoles.find(r => {
    if (!r.title || !matchedUserRole) return false;
    const titleNorm = r.title.trim().toLowerCase();
    const idNorm = (r.id || '').trim().toLowerCase();
    const userRoleNorm = matchedUserRole.trim().toLowerCase();
    return titleNorm === userRoleNorm || idNorm === userRoleNorm || userRoleNorm.startsWith(titleNorm) || titleNorm.startsWith(userRoleNorm);
  }) || {};
  const userModules = roleData.modules || [];
  const hasModule = (moduleName) => {
    if (isAdmin) return true;
    return userModules.some(m => m.trim().toUpperCase() === moduleName.trim().toUpperCase());
  };

  const canApprove = isAdmin || 
    hasModule('APPROVE SALES ORDERS') || 
    hasModule('SALES ORDER APPROVAL') || 
    hasModule('APPROVE SALES ORDER') ||
    statusStr === 'ADMIN' ||
    (statusStr.includes('MANAGER') && !statusStr.includes('ASSISTANT') && !statusStr.includes('JR'));

  useEffect(() => {
    if (location.state?.upgradeContact) {
      const c = location.state.upgradeContact;
      const todayDate = new Date().toISOString().split('T')[0];
      const initialForm = {
        id: c.id,
        name: c.name || '',
        number: c.phone || c.number || '',
        location: c.location || '',
        amount: c.amount || '',
        paymentMode: c.paymentMode || 'Half and Half',
        executionDate: c.executionDate || todayDate,
        description: c.description || '',
        approvalStatus: c.approvalStatus || (canApprove ? 'APPROVED' : 'PENDING')
      };
      setEditData(initialForm);
      setShowModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, navigate, canApprove]);

  const getApprovalStatus = (order) => (order.approvalStatus || 'PENDING').toUpperCase();

  // Fetch sales orders
  const loadData = () => {
    fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setSalesOrders(data.filter(c => c.status === 'SALES ORDER'));
      })
      .catch(err => console.error('Error fetching sales orders:', err));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSalesOrder = async (data) => {
    if (data.id) {
      // Optimistic update
      const targetApprovalStatus = data.approvalStatus || (canApprove ? 'APPROVED' : 'PENDING');
      const orderPayload = {
        ...data,
        status: 'SALES ORDER',
        phone: data.number,
        approvalStatus: targetApprovalStatus,
        approvedAt: targetApprovalStatus === 'APPROVED' ? (data.approvedAt || new Date().toISOString()) : null
      };
      const previousOrders = [...salesOrders];
      setSalesOrders(prev => prev.map(o => (String(o.id) === String(data.id)) ? { ...o, ...orderPayload } : o));

      try {
        const res = await fetch(`/api/contacts/${data.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(orderPayload)
        });
        const result = await res.json();
        if (result.success) {
          setShowModal(false);
          setEditData(null);
          loadData();
          window.dispatchEvent(new Event('contactsUpdated'));
        } else {
          setSalesOrders(previousOrders);
          alert(result.error || 'Failed to update Sales Order');
        }
      } catch (err) {
        console.error('Error updating order:', err);
        setSalesOrders(previousOrders);
        alert('Network error while updating Sales Order: ' + err.message);
      }
    } else {
      // Create new order
      const cleanNewPhone = String(data.number || '').replace(/\D/g, '');
      const existingPending = salesOrders.find(o => {
        const cleanExistingPhone = String(o.phone || '').replace(/\D/g, '');
        return cleanExistingPhone === cleanNewPhone && getApprovalStatus(o) === 'PENDING';
      });

      if (existingPending) {
        alert(`Cannot create Sales Order: A pending sales order already exists for this client number (${data.number}). Please approve or reject the active order first.`);
        return;
      }

      const todayDate = new Date().toISOString().split('T')[0];
      const targetApprovalStatus = canApprove ? 'APPROVED' : (data.approvalStatus || 'PENDING');
      const newRecord = {
        id: Date.now() + Math.floor(Math.random() * 10000),
        name: data.name,
        phone: data.number,
        location: data.location,
        description: data.description,
        status: 'SALES ORDER',
        amount: Number(String(data.amount || 0).replace(/,/g, '')) || 0,
        paymentMode: data.paymentMode || 'Half and Half',
        executionDate: data.executionDate || todayDate,
        assignedTo: username,
        approvalStatus: targetApprovalStatus,
        approvedAt: targetApprovalStatus === 'APPROVED' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString()
      };

      try {
        const res = await fetch('/api/sales-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newRecord)
        });
        const result = await res.json();
        if (result.success) {
          setShowModal(false);
          setEditData(null);
          window.dispatchEvent(new Event('contactsUpdated'));
          loadData();
        } else {
          alert(result.error || 'Failed to create Sales Order');
        }
      } catch (err) {
        console.error('Error saving Sales Order:', err);
        alert('Failed to save Sales Order: ' + err.message);
      }
    }
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this order?')) {
      const previousOrders = [...salesOrders];
      setSalesOrders(prev => prev.filter(o => String(o.id) !== String(id)));

      fetch(`/api/contacts/${id}`, { method: 'DELETE' })
        .then(res => res.json())
        .then(result => {
          if (result.success) {
            setSelectedIds(prev => {
              const next = new Set(prev);
              next.delete(id);
              next.delete(String(id));
              return next;
            });
            loadData();
            window.dispatchEvent(new Event('contactsUpdated'));
          } else {
            setSalesOrders(previousOrders);
            alert(result.error || 'Failed to delete order.');
          }
        })
        .catch(err => {
          console.error('Failed to delete order:', err);
          setSalesOrders(previousOrders);
          alert('Network error while deleting order: ' + err.message);
        });
    }
  };

  const handleUpdateStatus = (id, newStatus) => {
    const previousOrders = [...salesOrders];
    const nowIso = new Date().toISOString();

    // Instant optimistic update
    setSalesOrders(prev => prev.map(o => {
      if (String(o.id) === String(id)) {
        return {
          ...o,
          approvalStatus: newStatus,
          approvedAt: newStatus === 'APPROVED' ? (o.approvedAt || nowIso) : o.approvedAt
        };
      }
      return o;
    }));

    const updatePayload = { approvalStatus: newStatus };
    if (newStatus === 'APPROVED') {
      updatePayload.approvedAt = nowIso;
    }

    fetch(`/api/contacts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatePayload)
    })
    .then(res => res.json())
    .then(result => {
      if (result.success) {
        loadData();
        window.dispatchEvent(new Event('contactsUpdated'));
      } else {
        setSalesOrders(previousOrders);
        alert(result.error || 'Failed to update order status.');
      }
    })
    .catch(err => {
      console.error('Failed to update status:', err);
      setSalesOrders(previousOrders);
      alert('Network error while updating status: ' + err.message);
    });
  };

  const openEditModal = (order) => {
    setEditData({
      ...order,
      number: order.phone
    });
    setShowModal(true);
  };

  // Derived state for filtering
  const mySalesOrders = (isAdmin || canApprove) ? salesOrders : salesOrders.filter(order => order.assignedTo === username);

  const handleDialOrder = async (order) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach(track => track.stop());
      
      await sipService.dial(order.phone, order.id);
    } catch (err) {
      console.error("Mic or Dial error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
        alert("CRITICAL ERROR: Microphone access is blocked! Please allow it in your browser settings.");
      } else {
        alert("Failed to place call. Ensure SIP is registered.");
      }
    }
  };

  const filteredOrders = mySalesOrders.filter(order => {
    // Search filter
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = !q ||
      (order.name && order.name.toLowerCase().includes(q)) ||
      (order.id && String(order.id).toLowerCase().includes(q)) ||
      (order.phone && String(order.phone).toLowerCase().includes(q)) ||
      (order.assignedTo && order.assignedTo.toLowerCase().includes(q)) ||
      (order.location && order.location.toLowerCase().includes(q)) ||
      (order.description && order.description.toLowerCase().includes(q)) ||
      (order.paymentMode && order.paymentMode.toLowerCase().includes(q));
    
    // Tab filter
    let matchesTab = true;
    if (tabFilter === 'ALL') {
      matchesTab = getApprovalStatus(order) !== 'REJECTED';
    } else {
      matchesTab = getApprovalStatus(order) === tabFilter;
    }

    // Date filter
    let matchesDate = true;
    if (fromDate || toDate) {
      let targetDateStr = order.executionDate;
      if (targetDateStr && typeof targetDateStr === 'string') {
        if (targetDateStr.includes('T')) targetDateStr = targetDateStr.split('T')[0];
        else if (targetDateStr.includes(' ')) targetDateStr = targetDateStr.split(' ')[0];
      }
      if (!targetDateStr) {
        const createdDate = new Date(order.id);
        if (!isNaN(createdDate.getTime())) {
          const tzOffset = createdDate.getTimezoneOffset() * 60000;
          targetDateStr = new Date(createdDate - tzOffset).toISOString().slice(0, 10);
        }
      }
      
      if (fromDate && targetDateStr < fromDate) matchesDate = false;
      if (toDate && targetDateStr > toDate) matchesDate = false;
    }
    
    return matchesSearch && matchesTab && matchesDate;
  }).sort((a, b) => {
    const statusA = getApprovalStatus(a);
    const statusB = getApprovalStatus(b);
    
    if (statusA === 'PENDING' && statusB !== 'PENDING') return -1;
    if (statusB === 'PENDING' && statusA !== 'PENDING') return 1;
    
    const dateA = a.executionDate ? new Date(a.executionDate).getTime() : a.id;
    const dateB = b.executionDate ? new Date(b.executionDate).getTime() : b.id;
    
    return dateA - dateB;
  });

  const totalCount = filteredOrders.length;
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredOrders.slice(indexOfFirstRecord, indexOfLastRecord);

  const visibleIds = currentRecords.map(o => o.id);
  const isAllSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
  const isSomeSelected = visibleIds.some(id => selectedIds.has(id));

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (isAllSelected) {
        visibleIds.forEach(id => next.delete(id));
      } else {
        visibleIds.forEach(id => next.add(id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    const idsToDelete = Array.from(selectedIds);
    if (idsToDelete.length === 0 || isDeleting) return;
    if (!window.confirm(`Are you sure you want to delete ${idsToDelete.length} selected sales order(s)?`)) return;

    setIsDeleting(true);
    const previousOrders = [...salesOrders];
    const targetSet = new Set(idsToDelete.map(String));
    setSalesOrders(prev => prev.filter(o => !targetSet.has(String(o.id))));

    try {
      const results = await Promise.all(
        idsToDelete.map(id =>
          fetch(`/api/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' })
            .then(res => res.json().then(d => (res.ok && d.success ? id : null)))
            .catch(() => null)
        )
      );

      const deletedSet = new Set(results.filter(Boolean).map(String));
      if (deletedSet.size > 0) {
        setSelectedIds(prev => {
          const next = new Set(prev);
          deletedSet.forEach(id => {
            next.delete(id);
            next.delete(Number(id));
          });
          return next;
        });
        loadData();
        window.dispatchEvent(new Event('contactsUpdated'));
      } else {
        setSalesOrders(previousOrders);
        alert('Failed to delete selected orders.');
      }
    } catch (err) {
      setSalesOrders(previousOrders);
      alert('Network error while deleting orders: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const setThisMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const lastDayNum = new Date(year, now.getMonth() + 1, 0).getDate();
    const lastDay = String(lastDayNum).padStart(2, '0');
    setFromDate(`${year}-${month}-01`);
    setToDate(`${year}-${month}-${lastDay}`);
  };

  const setThisYear = () => {
    const now = new Date();
    const year = now.getFullYear();
    setFromDate(`${year}-01-01`);
    setToDate(`${year}-12-31`);
  };

  const clearDates = () => {
    setFromDate('');
    setToDate('');
  };

  const totalSalesAmount = filteredOrders
    .filter(order => getApprovalStatus(order) !== 'REJECTED')
    .reduce((sum, order) => sum + (parseFloat(String(order.amount).replace(/,/g, '')) || 0), 0);
  const approvedSalesAmount = filteredOrders
    .filter(order => getApprovalStatus(order) === 'APPROVED')
    .reduce((sum, order) => sum + (parseFloat(String(order.amount).replace(/,/g, '')) || 0), 0);
  const pendingSalesAmount = filteredOrders
    .filter(order => getApprovalStatus(order) === 'PENDING')
    .reduce((sum, order) => sum + (parseFloat(String(order.amount).replace(/,/g, '')) || 0), 0);

  const handleExport = () => {
    if (filteredOrders.length === 0) {
      alert("No data to export.");
      return;
    }
    
    const dataToExport = filteredOrders.map(order => ({
      'ORDER ID': order.id,
      'CLIENT NAME': order.name || '',
      'NUMBER': order.phone || '',
      'LOCATION': order.location || '',
      'AMOUNT': order.amount || 0,
      'PAYMENT MODE': order.paymentMode || '',
      'DATE': order.executionDate || '',
      'STATUS': getApprovalStatus(order),
      'DESCRIPTION': order.description || '',
      'CREATOR': order.assignedTo || ''
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales Orders");
    const fileName = `Sales_Orders_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const getTabCount = (tabName) => {
    if (tabName === 'ALL') return mySalesOrders.filter(o => getApprovalStatus(o) !== 'REJECTED').length;
    return mySalesOrders.filter(o => getApprovalStatus(o) === tabName).length;
  };

  return (
    <div className="sales-order-page">
      {/* HEADER */}
      <div className="so-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
        <div className="so-title-area">
          <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 900, textTransform: 'uppercase', color: 'var(--text-primary)' }}>SALES ORDER</h1>
          <div style={{ fontSize: '0.65rem', fontWeight: 800, letterSpacing: '2px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: '4px' }}>
            TRANSACTIONAL LEADS AND SALES ORDER
          </div>
        </div>
        
        <div className="so-actions" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {(isAdmin || canApprove) && selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={isDeleting}
              className="h-9 px-4 rounded-full bg-rose-500/15 hover:bg-rose-600 text-rose-500 hover:text-white border border-rose-500/30 text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              title="Delete selected sales orders"
            >
              <Trash2 size={14} />
              <span>{isDeleting ? 'DELETING...' : `DELETE (${selectedIds.size})`}</span>
            </button>
          )}

          {(isAdmin || canApprove) && (
            <button className="btn" onClick={handleExport} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '50px', border: '1px solid var(--border-color)', background: 'transparent', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
              <Download size={14} /> EXPORT DATA
            </button>
          )}

          <button className="btn btn-primary" onClick={() => setShowModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#064e3b', borderColor: '#064e3b', borderRadius: '50px', padding: '10px 24px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase' }}>
            <Plus size={16} /> CREATE ORDER
          </button>
        </div>
      </div>

      {/* FILTER TABS & QUICK PRESETS */}
      <div className="so-tabs-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map(tab => {
            const isSelected = tabFilter === tab;
            const activeColors = {
              PENDING: { bg: 'rgba(245, 158, 11, 0.2)', border: '#f59e0b', text: '#f59e0b' },
              APPROVED: { bg: 'rgba(16, 185, 129, 0.2)', border: '#10b981', text: '#10b981' },
              REJECTED: { bg: 'rgba(239, 68, 68, 0.2)', border: '#ef4444', text: '#ef4444' },
              ALL: { bg: 'rgba(59, 130, 246, 0.2)', border: '#3b82f6', text: '#3b82f6' }
            };
            const col = activeColors[tab] || activeColors.ALL;
            return (
              <button 
                key={tab}
                onClick={() => setTabFilter(tab)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '7px 18px', borderRadius: '50px',
                  fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer',
                  background: isSelected ? col.bg : 'transparent',
                  color: isSelected ? col.text : 'var(--text-secondary)',
                  border: isSelected ? `2px solid ${col.border}` : '1px solid var(--border-color)',
                  transition: 'all 0.15s ease'
                }}
              >
                {tab} 
                <span style={{ 
                  background: isSelected ? col.border : 'var(--bg-secondary)', 
                  color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                  padding: '2px 8px', borderRadius: '10px', fontSize: '0.65rem',
                  fontWeight: 900
                }}>
                  {getTabCount(tab)}
                </span>
              </button>
            );
          })}
        </div>

        {/* QUICK DATE PRESET BUTTONS (ADMIN / MANAGER ONLY) */}
        {(isAdmin || canApprove) && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button 
              onClick={setThisMonth}
              style={{
                padding: '6px 14px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 800,
                background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.3)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              <Calendar size={13} /> THIS MONTH
            </button>
            <button 
              onClick={setThisYear}
              style={{
                padding: '6px 14px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 800,
                background: 'rgba(168, 85, 247, 0.12)', color: '#a855f7', border: '1px solid rgba(168, 85, 247, 0.3)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              <Calendar size={13} /> THIS YEAR
            </button>
            {(fromDate || toDate) && (
              <button 
                onClick={clearDates}
                style={{
                  padding: '6px 14px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 800,
                  background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)',
                  cursor: 'pointer'
                }}
              >
                ✕ RESET DATES
              </button>
            )}
          </div>
        )}
      </div>

      {/* SUMMARY STATS CARDS (ADMIN / MANAGER ONLY) */}
      {(isAdmin || canApprove) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-secondary)', letterSpacing: '1px', textTransform: 'uppercase' }}>
              TOTAL SALES {fromDate || toDate ? '(SELECTED PERIOD)' : '(ALL TIME)'}
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-primary)' }}>
              ₹ {totalSalesAmount.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {filteredOrders.filter(o => getApprovalStatus(o) !== 'REJECTED').length} Total Order{filteredOrders.filter(o => getApprovalStatus(o) !== 'REJECTED').length === 1 ? '' : 's'}
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '16px', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981', letterSpacing: '1px', textTransform: 'uppercase' }}>
              APPROVED SALES
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#10b981' }}>
              ₹ {approvedSalesAmount.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {filteredOrders.filter(o => getApprovalStatus(o) === 'APPROVED').length} Approved Orders
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '16px', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#f59e0b', letterSpacing: '1px', textTransform: 'uppercase' }}>
              PENDING SALES
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#f59e0b' }}>
              ₹ {pendingSalesAmount.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {filteredOrders.filter(o => getApprovalStatus(o) === 'PENDING').length} Pending Orders
            </div>
          </div>
        </div>
      )}

      {/* SEARCH AND DATE ROW */}
      <div className="so-search-row" style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
        <div className="search-container" style={{ flex: 1, display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0 16px' }}>
          <Search size={18} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Search by client name, creator, order ID, phone..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', background: 'transparent', border: 'none', padding: '14px 12px', outline: 'none', color: 'var(--text-primary)' }}
          />
        </div>
        {(isAdmin || canApprove) && (
          <>
            <div className="date-picker-container" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0 16px', color: 'var(--text-secondary)' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>FROM:</span>
              <input 
                type="date" 
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', padding: '14px 0', fontFamily: 'inherit', fontWeight: 600, fontSize: '0.85rem' }}
              />
            </div>
            <div className="date-picker-container" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0 16px', color: 'var(--text-secondary)' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>TO:</span>
              <input 
                type="date" 
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', padding: '14px 0', fontFamily: 'inherit', fontWeight: 600, fontSize: '0.85rem' }}
              />
            </div>
          </>
        )}
      </div>

      {/* DATA TABLE */}
      <div className="so-table-container" style={{ background: 'var(--bg-secondary)', borderRadius: '16px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="crm-table" style={{ margin: 0, width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'rgba(255,255,255,0.02)' }}>
              <tr>
                {(isAdmin || canApprove) && (
                  <th style={{ width: '44px', textAlign: 'center', padding: '20px 12px' }}>
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => { if (el) el.indeterminate = isSomeSelected && !isAllSelected; }}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                      title="Select all on this page"
                    />
                  </th>
                )}
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>ORDER ID</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>CLIENT NAME</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>NUMBER</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>LOCATION</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>AMOUNT</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>PAYMENT MODE</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>DATE</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>STATUS</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>DESCRIPTION</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>CREATOR</th>
                <th style={{ fontSize: '0.65rem', padding: '20px 16px' }}>PROTOCOLS</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="12" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                    No orders found.
                  </td>
                </tr>
              ) : (
                currentRecords.map(order => {
                  const isChecked = selectedIds.has(order.id);
                  return (
                  <tr key={order.id} style={{ borderTop: '1px solid var(--border-color)', ...(isChecked ? { backgroundColor: 'rgba(19, 183, 130, 0.06)' } : {}) }}>
                    {(isAdmin || canApprove) && (
                      <td style={{ width: '44px', textAlign: 'center', padding: '14px 12px' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(order.id)}
                          className="w-4 h-4 rounded accent-[#13b782] cursor-pointer"
                        />
                      </td>
                    )}
                    <td style={{ fontWeight: 800 }}>#{String(order.id).slice(-6)}</td>
                    <td style={{ fontWeight: 600 }}>{order.name}</td>
                    <td>
                      <span 
                        onClick={() => handleDialOrder(order)}
                        style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer' }}
                        title="Click to dial"
                      >
                        {order.phone || order.number || '-'}
                      </span>
                    </td>
                    <td>{order.location}</td>
                    <td style={{ fontWeight: 700, color: 'var(--success-color, #13b782)' }}>₹ {order.amount || 0}</td>
                    <td>{order.paymentMode || '-'}</td>
                    <td>{(() => {
                      let dateStr = order.executionDate;
                      if (!dateStr) {
                        const createdDate = new Date(order.id);
                        const tzOffset = createdDate.getTimezoneOffset() * 60000;
                        dateStr = new Date(createdDate - tzOffset).toISOString().slice(0, 10);
                      }
                      if (!dateStr) return '-';
                      const parts = dateStr.split('-');
                      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
                      return dateStr;
                    })()}</td>
                    <td>
                      {(() => {
                        const status = getApprovalStatus(order);
                        const badgeColors = {
                          APPROVED: { bg: 'rgba(16, 185, 129, 0.15)', text: '#10b981', border: '1px solid rgba(16, 185, 129, 0.4)' },
                          REJECTED: { bg: 'rgba(239, 68, 68, 0.15)', text: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.4)' },
                          PENDING: { bg: 'rgba(245, 158, 11, 0.15)', text: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.4)' }
                        };
                        const s = badgeColors[status] || badgeColors.PENDING;
                        return (
                          <span style={{ 
                            background: s.bg, 
                            color: s.text, 
                            border: s.border, 
                            padding: '4px 12px', 
                            borderRadius: '50px', 
                            fontSize: '0.68rem', 
                            fontWeight: 800,
                            letterSpacing: '0.5px',
                            display: 'inline-block'
                          }}>
                            {status}
                          </span>
                        );
                      })()}
                    </td>
                    <td style={{ whiteSpace: 'pre-wrap' }}>{order.description || '-'}</td>
                    <td>{order.assignedTo || '-'}</td>
                    <td>
                      {(isAdmin || canApprove) ? (
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button 
                            type="button" 
                            onClick={() => openEditModal(order)} 
                            title="Edit Order" 
                            className="action-btn edit"
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            type="button" 
                            onClick={() => handleDelete(order.id)} 
                            title="Delete Order" 
                            className="action-btn delete"
                          >
                            <Trash2 size={16} />
                          </button>
                          {getApprovalStatus(order) === 'PENDING' ? (
                            <>
                              <button 
                                type="button" 
                                onClick={() => handleUpdateStatus(order.id, 'APPROVED')} 
                                title="Approve Order" 
                                className="action-btn approve"
                              >
                                <CheckCircle size={16} />
                              </button>
                              <button 
                                type="button" 
                                onClick={() => handleUpdateStatus(order.id, 'REJECTED')} 
                                title="Reject Order" 
                                className="action-btn reject"
                              >
                                <XCircle size={16} />
                              </button>
                            </>
                          ) : getApprovalStatus(order) === 'APPROVED' ? (
                            <button 
                              type="button" 
                              onClick={() => handleUpdateStatus(order.id, 'REJECTED')} 
                              title="Change to Rejected" 
                              className="action-btn reject"
                            >
                              <XCircle size={16} />
                            </button>
                          ) : (
                            <button 
                              type="button" 
                              onClick={() => handleUpdateStatus(order.id, 'APPROVED')} 
                              title="Change to Approved" 
                              className="action-btn approve"
                            >
                              <CheckCircle size={16} />
                            </button>
                          )}
                        </div>
                      ) : '-'}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <Pagination 
            totalRecords={totalCount} 
            recordsPerPage={recordsPerPage} 
            currentPage={currentPage} 
            onPageChange={setCurrentPage} 
            onRecordsPerPageChange={setRecordsPerPage} 
            pageSizeOptions={[10, 20, 50, 100, 1000000]}
          />
        </div>
      </div>

      <CreateSalesOrderModal 
        isOpen={showModal} 
        onClose={() => { setShowModal(false); setEditData(null); }} 
        onSave={handleSaveSalesOrder} 
        initialData={editData}
      />
    </div>
  );
};

export default SalesOrder;
