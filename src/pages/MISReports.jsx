import React, { useState, useEffect } from 'react';
import { BarChart2, Download, TrendingUp, Target, Users, Activity, Search, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import Pagination from '../components/Pagination';

const MISReports = () => {
  const [activeTab, setActiveTab] = useState('OVERVIEW');
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [revenueHistory, setRevenueHistory] = useState([]);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const [clientRecordsPerPage, setClientRecordsPerPage] = useState(10);
  
  const userStr = sessionStorage.getItem('loggedUser');
  let isAdmin = false;
  if (userStr) {
    try {
      const u = JSON.parse(userStr);
      isAdmin = u.status?.toUpperCase() === 'ADMIN' || u.role?.toUpperCase() === 'ADMIN';
    } catch (e) {}
  }
  const [metrics, setMetrics] = useState({
    revenue: 0,
    revenueBadge: '',
    leadEfficiency: 0,
    leadEfficiencyBadge: '',
    activeAssociates: 0,
    activeAssociatesBadge: 'STABLE',
    conversionRate: 0,
    conversionRateBadge: '',
    leadsConvertedPercent: 0,
    activeClientsPercent: 0,
    workEfficiency: 0
  });

  const [rawContacts, setRawContacts] = useState([]);
  const [rawUsers, setRawUsers] = useState([]);

  const normalizeDate = (dVal) => {
    if (!dVal) return '';
    const s = String(dVal).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(s)) {
      const parts = s.split(/[\/\-]/);
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return s.slice(0, 10);
  };

  const loadMISData = () => {
    Promise.all([
      fetch('/api/users?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json()),
      fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' }).then(res => res.json())
    ]).then(([users, contacts]) => {
      const usersList = Array.isArray(users) ? users : [];
      const contactsList = Array.isArray(contacts) ? contacts : [];
      setRawUsers(usersList);
      setRawContacts(contactsList);
      
      const now = Date.now();
      const activeAssoc = usersList.filter(u => u.status_label === 'ONLINE' || (u.lastActive && (now - u.lastActive < 5 * 60 * 1000))).length;

      const approvedOrders = contactsList.filter(c => c.status === 'SALES ORDER' && c.approvalStatus === 'APPROVED');
      
      const nowObj = new Date();
      const currentMonthStr = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}`;
      const monthlyRevenue = approvedOrders.reduce((sum, c) => {
        const cDate = normalizeDate(c.executionDate || c.approvedAt || c.createdAt);
        if (cDate && cDate.slice(0, 7) === currentMonthStr) {
          const amt = Number(String(c.amount || '').replace(/,/g, '')) || 0;
          return sum + amt;
        }
        return sum;
      }, 0);

      const conversionRate = contactsList.length > 0 
        ? (approvedOrders.length / contactsList.length) * 100 
        : 0;

      const workedLeads = contactsList.filter(c => {
        const stat = (c.status || '').toUpperCase();
        return stat && stat !== 'NEW' && stat !== 'UNREAD';
      });
      const leadEfficiency = contactsList.length > 0
        ? (workedLeads.length / contactsList.length) * 100
        : 0;

      const activeClients = contactsList.filter(c => c.status === 'SALES ORDER' || c.status === 'FREE TRIAL').length;
      const activeClientsPercent = contactsList.length > 0
        ? (activeClients / contactsList.length) * 100
        : 0;

      let totalEfficiencySum = 0;
      let activeUsersWithData = 0;
      usersList.forEach(u => {
        const isAssoc = (u.status || '').toLowerCase().includes('associate') || (u.role || '').toLowerCase().includes('associate');
        if (isAssoc) {
          const history = u.activeTimeHistory || {};
          const days = Object.keys(history);
          if (days.length > 0) {
            activeUsersWithData++;
            const avgSeconds = days.reduce((sum, d) => sum + (history[d] || 0), 0) / days.length;
            const avgMins = avgSeconds / 60;
            const eff = Math.min(100, Math.round((avgMins / 240) * 100));
            totalEfficiencySum += eff;
          } else if (u.activeTimeSeconds > 0) {
            activeUsersWithData++;
            const eff = Math.min(100, Math.round((u.activeTimeSeconds / 60 / 240) * 100));
            totalEfficiencySum += eff;
          }
        }
      });
      const workEfficiency = activeUsersWithData > 0 
        ? Math.max(30, Math.round(totalEfficiencySum / activeUsersWithData)) 
        : 85;

      const last7 = [];
      const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(nowObj.getFullYear(), nowObj.getMonth(), nowObj.getDate() - i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${day}`;

        const dayRevenue = approvedOrders.reduce((sum, c) => {
          const cDate = normalizeDate(c.executionDate || c.approvedAt || c.createdAt);
          if (cDate === dateStr) {
            const amt = Number(String(c.amount || '').replace(/,/g, '')) || 0;
            return sum + amt;
          }
          return sum;
        }, 0);

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        last7.push({
          label: daysOfWeek[d.getDay()],
          dayNum: `${d.getDate()} ${monthNames[d.getMonth()]}`,
          date: dateStr,
          value: dayRevenue
        });
      }
      setRevenueHistory(last7);

      const totalMonthlyTarget = usersList.reduce((sum, u) => {
        const t = Number(String(u.target || 0).replace(/,/g, ''));
        return sum + (isNaN(t) ? 0 : t);
      }, 0);
      const revBadge = totalMonthlyTarget > 0 ? `${Math.round((monthlyRevenue / totalMonthlyTarget) * 100)}% TARGET` : 'ON TRACK';
      const effBadge = contactsList.length > 0 ? `${workedLeads.length}/${contactsList.length} PROCESSED` : 'OPTIMAL';
      const convBadge = `${approvedOrders.length} CONVERTED`;

      setMetrics({
        revenue: monthlyRevenue,
        revenueBadge: revBadge,
        leadEfficiency: leadEfficiency.toFixed(1),
        leadEfficiencyBadge: effBadge,
        activeAssociates: activeAssoc,
        activeAssociatesBadge: `${activeAssoc} ONLINE`,
        conversionRate: conversionRate.toFixed(1),
        conversionRateBadge: convBadge,
        leadsConvertedPercent: Math.round(conversionRate),
        activeClientsPercent: Math.round(activeClientsPercent),
        workEfficiency
      });
    }).catch(err => console.error("Error fetching MIS data:", err));
  };

  useEffect(() => {
    loadMISData();
    const interval = setInterval(loadMISData, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setClientPage(1);
  }, [clientSearchTerm, activeTab]);

  const clientReportList = rawContacts.filter(c => 
    ['SALES ORDER', 'ACCOUNT OPEN', 'CONVERTED', 'FREE TRIAL'].includes(c.status)
  ).filter(c => {
    if (!clientSearchTerm) return true;
    const q = clientSearchTerm.toLowerCase();
    return (
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.status && c.status.toLowerCase().includes(q)) ||
      (c.assignedTo && c.assignedTo.toLowerCase().includes(q))
    );
  });

  const clientTotalCount = clientReportList.length;
  const clientLastIndex = clientPage * clientRecordsPerPage;
  const clientFirstIndex = clientLastIndex - clientRecordsPerPage;
  const currentClientRecords = clientReportList.slice(clientFirstIndex, clientLastIndex);
  
  const tabs = ['OVERVIEW', 'EMPLOYEE REPORT', 'LEAD REPORT', 'CLIENT REPORT'];

  const maxVal = Math.max(...revenueHistory.map(d => d.value), 10000);
  const points = revenueHistory.map((p, i) => {
    const x = 70 + i * 110;
    const y = 210 - (p.value / maxVal) * 180;
    return { ...p, x, y };
  });

  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ');
  const areaPoints = points.length > 0 
    ? `${points[0].x},210 ` + points.map(p => `${p.x},${p.y}`).join(' ') + ` ${points[points.length - 1].x},210`
    : '';

  const getAssignedCountForUser = (user) => {
    if (!user) return 0;
    const uName = (user.username || '').trim().toLowerCase();
    const uNum = (user.number || '').trim().toLowerCase();
    return rawContacts.filter(c => {
      const assigned = (c.assignedTo || c.assignedUser || c.assignee || '').trim().toLowerCase();
      return assigned && (assigned === uName || assigned === uNum);
    }).length;
  };

  const totalAssignedLeadsCount = rawContacts.filter(c => {
    const assigned = (c.assignedTo || c.assignedUser || c.assignee || '').trim().toLowerCase();
    return assigned && assigned !== 'unassigned' && assigned !== 'none' && assigned !== '';
  }).length;
  const totalUnassignedLeadsCount = Math.max(0, rawContacts.length - totalAssignedLeadsCount);
  const activeAssociatesCount = rawUsers.filter(u => u.status_label === 'ONLINE' || (u.lastActive && (Date.now() - u.lastActive < 5 * 60 * 1000))).length;

  const filteredUsers = rawUsers.filter(u => {
    if (!employeeSearchTerm) return true;
    const term = employeeSearchTerm.toLowerCase();
    return (u.username || '').toLowerCase().includes(term) ||
           (u.status || '').toLowerCase().includes(term) ||
           (u.extension || '').toLowerCase().includes(term);
  });

  const handleExportSingleUser = (user) => {
    if (!user) return;
    const uName = (user.username || '').trim();
    const uNum = (user.number || '').trim();
    const uExt = user.extension || uNum || '-';
    const isOnline = user.status_label === 'ONLINE' || (user.lastActive && (Date.now() - user.lastActive < 5 * 60 * 1000));
    
    const userLeads = rawContacts.filter(c => {
      const assigned = (c.assignedTo || c.assignedUser || c.assignee || '').trim().toLowerCase();
      return assigned && (assigned === uName.toLowerCase() || assigned === uNum.toLowerCase());
    });

    const userSalesOrders = userLeads.filter(c => c.status === 'SALES ORDER' && c.approvalStatus === 'APPROVED');
    const userRevenue = userSalesOrders.reduce((sum, c) => sum + (Number(String(c.amount || '').replace(/,/g, '')) || 0), 0);
    const userFreeTrials = userLeads.filter(c => c.status === 'FREE TRIAL').length;
    const userFollowUps = userLeads.filter(c => c.status === 'FOLLOW UP').length;
    const userInterested = userLeads.filter(c => c.status === 'INTERESTED').length;

    const profileSummary = [
      { 'Metric': 'Associate Name', 'Details': uName },
      { 'Metric': 'Extension / User ID', 'Details': uExt },
      { 'Metric': 'Role / Designation', 'Details': user.status || user.role || 'Associate' },
      { 'Metric': 'Current Status', 'Details': isOnline ? 'ONLINE' : 'OFFLINE' },
      { 'Metric': 'Monthly Sales Target', 'Details': user.target ? `₹ ${Number(user.target).toLocaleString('en-IN')}` : '-' },
      { 'Metric': 'Total Assigned Leads', 'Details': userLeads.length },
      { 'Metric': 'Approved Sales Orders', 'Details': userSalesOrders.length },
      { 'Metric': 'Total Revenue Generated', 'Details': `₹ ${userRevenue.toLocaleString('en-IN')}` },
      { 'Metric': 'Active Free Trials', 'Details': userFreeTrials },
      { 'Metric': 'Active Follow Ups', 'Details': userFollowUps },
      { 'Metric': 'Interested Prospects', 'Details': userInterested },
      { 'Metric': 'Report Generated At', 'Details': new Date().toLocaleString() }
    ];

    const leadRows = userLeads.map((c, idx) => ({
      'S.NO': idx + 1,
      'PROSPECT NAME': c.name || '-',
      'MOBILE NUMBER': c.phone || '-',
      'LOCATION': c.location || '-',
      'POOL': c.pool || 'FRESH',
      'STATUS / DISPOSITION': c.status || 'NEW',
      'APPROVAL STATUS': c.approvalStatus || '-',
      'AMOUNT': c.amount ? `₹${c.amount}` : '-',
      'PAYMENT MODE': c.paymentMode || '-',
      'DESCRIPTION / REMARKS': c.description || '-',
      'CREATED / UPDATED DATE': c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : (c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '-')
    }));

    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet(profileSummary);
    wsSummary['!cols'] = [{ wch: 28 }, { wch: 34 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Associate Summary");

    if (leadRows.length > 0) {
      const wsLeads = XLSX.utils.json_to_sheet(leadRows);
      wsLeads['!cols'] = [
        { wch: 8 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
        { wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 30 }, { wch: 18 }
      ];
      XLSX.utils.book_append_sheet(wb, wsLeads, "Assigned Leads List");
    } else {
      const wsEmpty = XLSX.utils.json_to_sheet([{ 'Message': 'No leads currently assigned to this associate.' }]);
      XLSX.utils.book_append_sheet(wb, wsEmpty, "Assigned Leads List");
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const safeName = uName.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
    XLSX.writeFile(wb, `${safeName}_Leads_Report_${todayStr}.xlsx`);
  };

  const handleExportEmployeeExcel = () => {
    const usersToExport = filteredUsers.length > 0 ? filteredUsers : rawUsers;
    if (usersToExport.length === 0) {
      alert("No associate data available to export.");
      return;
    }

    if (usersToExport.length === 1) {
      handleExportSingleUser(usersToExport[0]);
      return;
    }

    const employeeRows = usersToExport.map((u, idx) => ({
      'S.NO': idx + 1,
      'ASSOCIATE NAME': (u.username || '').trim(),
      'ROLE / DESIGNATION': u.status || 'Associate',
      'EXTENSION / ID': u.extension || u.number || '-',
      'CURRENT STATUS': u.status_label || (u.lastActive && (Date.now() - u.lastActive < 5 * 60 * 1000) ? 'ONLINE' : 'OFFLINE'),
      'ASSIGNED LEADS': getAssignedCountForUser(u),
      'MONTHLY TARGET (₹)': u.target ? `₹ ${Number(u.target).toLocaleString('en-IN')}` : '-'
    }));

    employeeRows.push({
      'S.NO': '',
      'ASSOCIATE NAME': 'TOTAL',
      'ROLE / DESIGNATION': `${usersToExport.length} Associates`,
      'EXTENSION / ID': '',
      'CURRENT STATUS': `${usersToExport.filter(u => u.status_label === 'ONLINE' || (u.lastActive && (Date.now() - u.lastActive < 5 * 60 * 1000))).length} Online`,
      'ASSIGNED LEADS': usersToExport.reduce((sum, u) => sum + getAssignedCountForUser(u), 0),
      'MONTHLY TARGET (₹)': ''
    });

    const userNamesSet = new Set(usersToExport.map(u => (u.username || '').trim().toLowerCase()));
    const userNumbersSet = new Set(usersToExport.map(u => (u.number || '').trim().toLowerCase()));

    const assignedLeadsBreakdown = rawContacts
      .filter(c => {
        const assigned = (c.assignedTo || '').trim().toLowerCase();
        return assigned && (userNamesSet.has(assigned) || userNumbersSet.has(assigned));
      })
      .map((c, idx) => ({
        'S.NO': idx + 1,
        'ASSIGNED ASSOCIATE': c.assignedTo,
        'PROSPECT NAME': c.name || '',
        'MOBILE NUMBER': c.phone || '',
        'LOCATION': c.location || '',
        'POOL': c.pool || 'FRESH',
        'LEAD STATUS': c.status || 'NEW',
        'CREATED DATE': c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''
      }));

    const wb = XLSX.utils.book_new();
    const wsEmployees = XLSX.utils.json_to_sheet(employeeRows);
    wsEmployees['!cols'] = [
      { wch: 8 }, { wch: 28 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 22 }
    ];
    XLSX.utils.book_append_sheet(wb, wsEmployees, "Associate Directory");

    if (assignedLeadsBreakdown.length > 0) {
      const wsLeads = XLSX.utils.json_to_sheet(assignedLeadsBreakdown);
      wsLeads['!cols'] = [
        { wch: 8 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 16 }
      ];
      XLSX.utils.book_append_sheet(wb, wsLeads, "Assigned Leads List");
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Associate_Directory_Assigned_Leads_${todayStr}.xlsx`);
  };

  const handleExportExcel = () => {
    if (rawContacts.length === 0 && rawUsers.length === 0) {
      alert("No data available to export.");
      return;
    }
    
    const summaryData = [
      { Metric: "Total Associates", Value: rawUsers.length },
      { Metric: "Active Online Associates", Value: activeAssociatesCount },
      { Metric: "Total Assigned Leads", Value: totalAssignedLeadsCount },
      { Metric: "Unassigned Leads Pool", Value: totalUnassignedLeadsCount },
      { Metric: "Total Leads in System", Value: rawContacts.length },
      { Metric: "This Month Revenue", Value: `₹ ${metrics.revenue.toLocaleString('en-IN')}` },
      { Metric: "Lead Efficiency", Value: `${metrics.leadEfficiency}%` },
      { Metric: "Conversion Rate", Value: `${metrics.conversionRate}%` },
      { Metric: "Work Efficiency", Value: `${metrics.workEfficiency}%` }
    ];

    const usersDataWithLeads = rawUsers.map((u, idx) => ({
      'S.NO': idx + 1,
      'ASSOCIATE NAME': (u.username || '').trim(),
      'ROLE': u.status || 'Associate',
      'EXTENSION': u.extension || u.number || '-',
      'STATUS': u.status_label || (u.lastActive && (Date.now() - u.lastActive < 5 * 60 * 1000) ? 'ONLINE' : 'OFFLINE'),
      'ASSIGNED LEADS': getAssignedCountForUser(u),
      'MONTHLY TARGET': u.target || 0
    }));

    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    const wsContacts = XLSX.utils.json_to_sheet(rawContacts);
    const wsUsers = XLSX.utils.json_to_sheet(usersDataWithLeads);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsSummary, "Summary Metrics");
    XLSX.utils.book_append_sheet(wb, wsUsers, "Associates & Leads");
    XLSX.utils.book_append_sheet(wb, wsContacts, "All Leads Database");

    const todayStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `MIS_Complete_Report_${todayStr}.xlsx`);
  };
  
  return (
    <div className="min-h-screen p-6 sm:p-8 md:p-10 bg-[var(--bg-color)] text-[var(--text-primary)] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[var(--text-secondary,#94a3b8)] uppercase flex items-center gap-1.5 mb-1">
            <BarChart2 size={14} className="text-emerald-400" /> MANAGEMENT INFORMATION SYSTEM
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">MIS REPORTS</h1>
        </div>
        <button 
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-600/25 active:scale-95 shrink-0 self-start sm:self-auto" 
          onClick={handleExportExcel}
          title="Download complete MIS report in Excel (.xlsx) format"
        >
          <Download size={15} /> EXPORT ALL REPORTS (.XLSX)
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-8">
        {tabs.map(tab => (
          <button 
            key={tab} 
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-2 shrink-0 border ${
              activeTab === tab 
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-600/30' 
                : 'bg-[var(--bg-surface,#111827)] border-[var(--border-color,rgba(255,255,255,0.08))] text-[var(--text-secondary,#94a3b8)] hover:text-white'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'OVERVIEW' && <TrendingUp size={14} />}
            {tab === 'EMPLOYEE REPORT' && <Users size={14} />}
            {tab === 'LEAD REPORT' && <Target size={14} />}
            {tab === 'CLIENT REPORT' && <Activity size={14} />}
            <span>{tab}</span>
          </button>
        ))}
      </div>

      {activeTab === 'OVERVIEW' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <TrendingUp size={18} />
                </div>
                <div className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {metrics.revenueBadge || 'ON TRACK'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase tracking-wider mb-1">THIS MONTH REVENUE</div>
                <div className="text-2xl font-black text-[var(--text-primary)]">₹{metrics.revenue.toLocaleString('en-IN')}</div>
              </div>
            </div>
            
            <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                  <Target size={18} />
                </div>
                <div className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {metrics.leadEfficiencyBadge || 'OPTIMAL'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase tracking-wider mb-1">LEAD EFFICIENCY</div>
                <div className="text-2xl font-black text-[var(--text-primary)]">{metrics.leadEfficiency}%</div>
              </div>
            </div>
            
            <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                  <Users size={18} />
                </div>
                <div className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {metrics.activeAssociatesBadge || 'STABLE'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase tracking-wider mb-1">ACTIVE ASSOCIATES</div>
                <div className="text-2xl font-black text-[var(--text-primary)]">{metrics.activeAssociates}</div>
              </div>
            </div>
            
            <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <Activity size={18} />
                </div>
                <div className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  {metrics.conversionRateBadge || 'ACTIVE'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase tracking-wider mb-1">CONVERSION RATE</div>
                <div className="text-2xl font-black text-[var(--text-primary)]">{metrics.conversionRate}%</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-6 sm:p-8 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-6">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] uppercase tracking-wider">REVENUE VELOCITY</h3>
                  <p className="text-xs text-[var(--text-secondary,#94a3b8)]">GROWTH PROGRESSION OVER LAST 7 DAYS</p>
                </div>
                <span className="text-[11px] font-extrabold px-3 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 self-start sm:self-auto">
                  7-DAY TOTAL: ₹{revenueHistory.reduce((s, d) => s + (d.value || 0), 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="overflow-x-auto">
                <svg viewBox="0 0 800 270" className="w-full h-auto min-w-[500px]">
                   <defs>
                     <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                       <stop offset="75%" stopColor="#10b981" stopOpacity="0.06" />
                       <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                     </linearGradient>
                   </defs>

                   <text x="10" y="34" fill="#64748b" fontSize="10">₹{(maxVal).toLocaleString('en-IN')}</text>
                   <text x="10" y="124" fill="#64748b" fontSize="10">₹{(Math.round(maxVal / 2)).toLocaleString('en-IN')}</text>
                   <text x="10" y="214" fill="#64748b" fontSize="10">₹0</text>
                   
                   <line x1="60" y1="30" x2="760" y2="30" stroke="var(--border-color, rgba(255,255,255,0.06))" strokeDasharray="3,3" />
                   <line x1="60" y1="120" x2="760" y2="120" stroke="var(--border-color, rgba(255,255,255,0.06))" strokeDasharray="3,3" />
                   <line x1="60" y1="210" x2="760" y2="210" stroke="var(--border-color, rgba(255,255,255,0.08))" />
                   
                   {areaPoints && (
                     <polygon points={areaPoints} fill="url(#revAreaGrad)" />
                   )}

                   {points.length > 1 && (
                     <polyline points={polylinePoints} fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                   )}
                   
                   {points.map((p, i) => (
                     <g key={i} 
                        onMouseEnter={() => setHoveredPoint(p.date)}
                        onMouseLeave={() => setHoveredPoint(null)}
                        className="cursor-pointer"
                     >
                       {p.value > 0 && (
                         <circle cx={p.x} cy={p.y} r="10" fill="rgba(16, 185, 129, 0.22)" />
                       )}
                       <circle cx={p.x} cy={p.y} r={p.value > 0 ? "6" : "4"} fill="#10b981" stroke="var(--bg-surface, #111827)" strokeWidth="2.5" />
                       <rect x={p.x - 45} y="0" width="90" height="270" fill="transparent" />
                       <text x={p.x} y="233" fill={p.value > 0 ? "#10b981" : "var(--text-secondary, #64748b)"} fontSize="12" textAnchor="middle" fontWeight={p.value > 0 ? "800" : "600"}>{p.label}</text>
                       <text x={p.x} y="250" fill="var(--text-secondary, #64748b)" fontSize="10" textAnchor="middle">{p.dayNum}</text>
                       
                       {hoveredPoint === p.date && (
                         <>
                           <line x1={p.x} y1="30" x2={p.x} y2="210" stroke="rgba(16, 185, 129, 0.45)" strokeWidth="1.5" strokeDasharray="2,2" />
                           <g transform={`translate(${p.x > 500 ? p.x - 150 : p.x + 12}, ${Math.max(25, p.y - 35)})`}>
                             <rect width="145" height="52" rx="8" fill="var(--bg-surface, #111827)" stroke="#10b981" strokeWidth="1.2" filter="drop-shadow(0 6px 14px rgba(0,0,0,0.2))" />
                             <text x="12" y="20" fill="var(--text-primary, #fff)" fontSize="11" fontWeight="800">{p.label}, {p.dayNum}</text>
                             <text x="12" y="38" fill="#10b981" fontSize="13" fontWeight="900">Rev: ₹{p.value.toLocaleString('en-IN')}</text>
                           </g>
                         </>
                       )}
                     </g>
                   ))}
                </svg>
              </div>
            </div>
            
            <div className="p-6 sm:p-8 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)] uppercase tracking-wider mb-6">PERFORMANCE OVERVIEW</h3>
                
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-[var(--text-secondary,#94a3b8)]">LEADS CONVERTED</span>
                      <span className="text-[var(--text-primary)]">{metrics.leadsConvertedPercent}%</span>
                    </div>
                    <div className="h-2 bg-emerald-500/20 dark:bg-emerald-950/60 border border-emerald-500/30 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${metrics.leadsConvertedPercent}%` }}></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-[var(--text-secondary,#94a3b8)]">ACTIVE CLIENTS</span>
                      <span className="text-[var(--text-primary)]">{metrics.activeClientsPercent}%</span>
                    </div>
                    <div className="h-2 bg-blue-500/20 dark:bg-blue-950/60 border border-blue-500/30 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${metrics.activeClientsPercent}%` }}></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-[var(--text-secondary,#94a3b8)]">SYSTEM ONLINE</span>
                      <span className="text-[var(--text-primary)]">100%</span>
                    </div>
                    <div className="h-2 bg-emerald-500/20 dark:bg-emerald-950/60 border border-emerald-500/30 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: '100%' }}></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className="text-[var(--text-secondary,#94a3b8)]">WORK EFFICIENCY</span>
                      <span className="text-[var(--text-primary)]">{metrics.workEfficiency}%</span>
                    </div>
                    <div className="h-2 bg-amber-500/20 dark:bg-amber-950/60 border border-amber-500/30 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${metrics.workEfficiency}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === 'EMPLOYEE REPORT' && (
        <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md">
          {/* Top KPI Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex flex-col">
              <span className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase">TOTAL ASSOCIATES</span>
              <span className="text-2xl font-black text-[var(--text-primary)] mt-1">{rawUsers.length}</span>
            </div>
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col">
              <span className="text-[10px] font-bold text-emerald-400 uppercase">ALL ASSIGNED LEADS</span>
              <span className="text-2xl font-black text-emerald-400 mt-1">{totalAssignedLeadsCount}</span>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex flex-col">
              <span className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase">UNASSIGNED POOL</span>
              <span className="text-2xl font-black text-amber-400 mt-1">{totalUnassignedLeadsCount}</span>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex flex-col">
              <span className="text-[10px] font-bold text-[var(--text-secondary,#94a3b8)] uppercase">TOTAL LEADS POOL</span>
              <span className="text-2xl font-black text-[var(--text-primary)] mt-1">{rawContacts.length}</span>
            </div>
          </div>

          {/* Table Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-bold text-[var(--text-primary)] uppercase tracking-wider">ASSOCIATE DIRECTORY & METRICS</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)]">
                {filteredUsers.length} MEMBERS
              </span>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search associate..." 
                  value={employeeSearchTerm}
                  onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                  className="w-56 h-10 pl-9 pr-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-emerald-500/50"
                />
              </div>
              <button 
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                onClick={handleExportEmployeeExcel}
                title="Download Associate Directory & Assigned Leads in Excel (.xlsx) format"
              >
                <Download size={14} /> EXPORT EXCEL
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] font-bold uppercase tracking-wider bg-[var(--bg-primary)]">
                  <th className="py-3 px-4">Associate Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Current Status</th>
                  <th className="py-3 px-4 text-center">Assigned Leads</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filteredUsers.map((u, i) => {
                  const assignedCount = getAssignedCountForUser(u);
                  const isOnline = u.status_label === 'ONLINE' || (u.lastActive && (Date.now() - u.lastActive < 5 * 60 * 1000));
                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-400 font-bold flex items-center justify-center shrink-0">
                            {(u.username || 'U').trim().charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[var(--text-primary)]">{u.username}</div>
                            {u.extension && <span className="text-[10px] font-mono text-[var(--text-secondary,#94a3b8)]">Ext: {u.extension}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary,#94a3b8)]">{u.status}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          isOnline ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' : 'bg-slate-500/15 text-slate-400 border-slate-500/20'
                        }`}>
                          {isOnline ? 'ONLINE' : 'OFFLINE'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] font-bold text-[var(--text-primary)]">
                          {assignedCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button 
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--border-color)]/30 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-[var(--border-color)]"
                          onClick={() => handleExportSingleUser(u)}
                          title={`Download ${u.username}'s complete data & assigned leads in Excel`}
                        >
                          <Download size={12} /> Export (.xlsx)
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--border-color)] bg-[var(--bg-primary)] font-bold text-[var(--text-primary)]">
                  <td className="py-3 px-4">TOTAL ({filteredUsers.length} Associates)</td>
                  <td className="py-3 px-4">-</td>
                  <td className="py-3 px-4 text-emerald-400">{activeAssociatesCount} Online</td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold">
                      {filteredUsers.reduce((sum, u) => sum + getAssignedCountForUser(u), 0)} Leads
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button 
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      onClick={handleExportEmployeeExcel}
                      title="Export all associates directory & leads"
                    >
                      <Download size={12} /> Export All
                    </button>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'LEAD REPORT' && (
        <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md">
          <h2 className="text-base font-bold text-[var(--text-primary)] uppercase tracking-wider mb-4">LEAD STATUS DISTRIBUTION</h2>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-color)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] font-bold uppercase tracking-wider bg-[var(--bg-secondary)]/50">
                  <th className="py-3 px-4">Status Type</th>
                  <th className="py-3 px-4">Total Count</th>
                  <th className="py-3 px-4">Share %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {Object.entries(
                  rawContacts.reduce((acc, c) => {
                    const s = c.status || 'NEW';
                    acc[s] = (acc[s] || 0) + 1;
                    return acc;
                  }, {})
                ).sort((a,b) => b[1] - a[1]).map(([status, count], i) => (
                  <tr key={i} className="hover:bg-slate-500/10 transition-colors">
                    <td className="py-3 px-4 font-bold text-[var(--text-primary)]">{status}</td>
                    <td className="py-3 px-4 font-black text-[var(--text-primary)]">{count}</td>
                    <td className="py-3 px-4 text-[var(--text-secondary,#94a3b8)] font-medium">
                      {rawContacts.length > 0 ? Math.round((count / rawContacts.length) * 100) : 0}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'CLIENT REPORT' && (
        <div className="p-6 rounded-2xl bg-[var(--bg-surface,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)] uppercase tracking-wider">ACTIVE CLIENTS & REVENUE</h2>
              <div className="text-[11px] font-bold text-[var(--text-secondary,#94a3b8)] mt-0.5">
                Total {clientTotalCount} Client{clientTotalCount === 1 ? '' : 's'} with Active Services & Conversions
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search client, status, manager..." 
                  value={clientSearchTerm}
                  onChange={(e) => setClientSearchTerm(e.target.value)}
                  className="w-56 h-10 pl-9 pr-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-xs text-[var(--text-primary)] placeholder-slate-400 focus:outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary,#94a3b8)] font-bold uppercase tracking-wider bg-[var(--bg-primary)]">
                  <th className="py-3 px-4">Client Name</th>
                  <th className="py-3 px-4">Service Status</th>
                  <th className="py-3 px-4">Approval</th>
                  <th className="py-3 px-4">Manager</th>
                  <th className="py-3 px-4 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {currentClientRecords.map((c, i) => (
                  <tr key={c.id || i} className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3 px-4 font-bold text-[var(--text-primary)]">{c.name || c.phone}</td>
                    <td className="py-3 px-4 text-[var(--text-secondary,#94a3b8)]">{c.status}</td>
                    <td className="py-3 px-4">
                      {c.status === 'SALES ORDER' && (
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          c.approvalStatus === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/15 text-amber-400 border-amber-500/20'
                        }`}>
                          {c.approvalStatus || 'PENDING'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary,#94a3b8)]">{c.assignedTo || 'Unassigned'}</td>
                    <td className="py-3 px-4 font-black text-emerald-400 text-right">
                      {c.amount ? `₹${Number(String(c.amount).replace(/,/g, '')).toLocaleString('en-IN')}` : '-'}
                    </td>
                  </tr>
                ))}
                {currentClientRecords.length === 0 && (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-xs text-[var(--text-secondary,#94a3b8)]">
                      {clientSearchTerm ? 'No matching clients found.' : 'No active clients found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination 
              totalRecords={clientTotalCount} 
              recordsPerPage={clientRecordsPerPage} 
              currentPage={clientPage} 
              onPageChange={setClientPage} 
              onRecordsPerPageChange={setClientRecordsPerPage} 
              pageSizeOptions={[10, 20, 50, 100, 1000000]}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default MISReports;
