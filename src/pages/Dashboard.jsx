import React, { useState, useEffect } from 'react';
import { useOutletContext, NavLink } from 'react-router-dom';
import { Target, BarChart2, Award, TrendingUp, Crosshair, CheckCircle, Activity, Users, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const monthData = [
  { name: 'Emp 1', revenue: 0 },
  { name: 'Emp 2', revenue: 0 },
  { name: 'Emp 3', revenue: 0 },
  { name: 'Emp 4', revenue: 0 },
  { name: 'Emp 5', revenue: 0 },
];

const weekData = [
  { name: 'Emp 1', revenue: 0 },
  { name: 'Emp 2', revenue: 0 },
  { name: 'Emp 3', revenue: 0 },
  { name: 'Emp 4', revenue: 0 },
  { name: 'Emp 5', revenue: 0 },
];

const dayData = [
  { name: 'Emp 1', revenue: 0 },
  { name: 'Emp 2', revenue: 0 },
  { name: 'Emp 3', revenue: 0 },
  { name: 'Emp 4', revenue: 0 },
  { name: 'Emp 5', revenue: 0 },
];

const colorStyles = {
  blue: { text: 'text-blue-500', bg: 'text-blue-500' },
  indigo: { text: 'text-indigo-500', bg: 'text-indigo-500' },
  green: { text: 'text-emerald-500', bg: 'text-emerald-500' },
  purple: { text: 'text-purple-500', bg: 'text-purple-500' },
  orange: { text: 'text-amber-500', bg: 'text-amber-500' }
};

const InsightCard = ({ title, value, subtitle, icon: Icon, colorClass }) => {
  const colors = colorStyles[colorClass] || colorStyles.blue;
  return (
    <div className="p-6 flex flex-col gap-4 bg-[var(--bg-secondary,#111827)] rounded-2xl shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))] transition-all">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-white/[0.03] shadow-inner ${colors.bg}`}>
        <Icon size={20} />
      </div>
      <div>
        <h3 className="text-xs font-bold text-[var(--text-secondary,#94a3b8)] tracking-wider mb-2 uppercase">{title}</h3>
        <p className={`text-2xl font-black ${colors.text}`}>{value}</p>
        {subtitle && (
          <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-1.5 block tracking-wide">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { loggedUser, selectedManagerFilter, globalTeams, subordinateMap = {}, subordinateUsernamesMap = {} } = useOutletContext();
  const statusStr = (loggedUser?.status || loggedUser?.role || '').toUpperCase();
  const isAdmin = statusStr === 'ADMIN' || statusStr.includes('HR');
  
  const myTeams = globalTeams ? globalTeams.filter(t => {
    const cmdr = t.commander ? t.commander.toUpperCase() : '';
    const myName = loggedUser?.username ? loggedUser.username.toUpperCase() : '';
    const myNum = loggedUser?.number ? String(loggedUser.number).toUpperCase() : '';
    return cmdr === myName || cmdr === myNum;
  }) : [];
  
  const mySubordinateIds = loggedUser ? (subordinateMap[loggedUser.username] || []) : [];
  const hasManagerPrivileges = isAdmin || myTeams.length > 0;

  const selectedManagerSubordinateIds = selectedManagerFilter ? (subordinateMap[selectedManagerFilter] || []) : [];
  const hasSelectedManagerTeam = selectedManagerSubordinateIds.length > 0;
  const showScopeToggle = !isAdmin || (selectedManagerFilter && selectedManagerFilter !== 'ALL');

  const [timeRange, setTimeRange] = useState('monthly');
  const [chartViewScope, setChartViewScope] = useState('all');
  const [teamGoal, setTeamGoal] = useState('0');
  const [usersMap, setUsersMap] = useState({}); // To map number to username
  const [teamMembers, setTeamMembers] = useState([]);
  const [memberSalesMap, setMemberSalesMap] = useState({});
  
  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(users => {
        const map = {};
        users.forEach(u => {
          map[u.number] = u.username;
          map[u.username] = u.username;
        });
        setUsersMap(map);

        const mySubordinateUsernames = mySubordinateIds.map(id => map[id]).filter(Boolean);

        if (hasManagerPrivileges && (!selectedManagerFilter || selectedManagerFilter === 'ALL')) {
          const targetUsers = isAdmin ? users : users.filter(u => u.username === loggedUser?.username || mySubordinateUsernames.includes(u.username) || mySubordinateIds.includes(u.number));
          const totalTarget = targetUsers.reduce((sum, u) => {
            const t = Number(String(u.target || '120000').replace(/,/g, ''));
            return sum + (isNaN(t) ? 0 : t);
          }, 0);
          setTeamGoal(totalTarget > 0 ? totalTarget.toLocaleString('en-IN') : '0');
        } else if (hasManagerPrivileges && selectedManagerFilter !== 'ALL') {
          if (hasSelectedManagerTeam) {
            const subordinateUsernames = selectedManagerSubordinateIds.map(id => map[id]).filter(Boolean);
            const targetUsers = users.filter(u => u.username === selectedManagerFilter || subordinateUsernames.includes(u.username) || selectedManagerSubordinateIds.includes(u.number));
            const totalTarget = targetUsers.reduce((sum, u) => {
              const t = Number(String(u.target || '120000').replace(/,/g, ''));
              return sum + (isNaN(t) ? 0 : t);
            }, 0);
            setTeamGoal(totalTarget > 0 ? totalTarget.toLocaleString('en-IN') : '0');
          } else {
            const selectedUser = users.find(u => u.username === selectedManagerFilter);
            const userTarget = selectedUser?.target || '1,20,000';
            const parsed = Number(String(userTarget).replace(/,/g, ''));
            setTeamGoal(!isNaN(parsed) ? parsed.toLocaleString('en-IN') : userTarget);
          }
        } else {
          const userTarget = loggedUser?.target || '1,20,000';
          const parsed = Number(String(userTarget).replace(/,/g, ''));
          setTeamGoal(!isNaN(parsed) ? parsed.toLocaleString('en-IN') : userTarget);
        }

        // Filter users based on role and selected manager filter for the operations table
        let filteredMembers = [];
        const myAssignedUserNumbers = [];
        myTeams.forEach(t => {
          if (t.assignedUsers) {
            myAssignedUserNumbers.push(...t.assignedUsers);
          }
        });

        if (isAdmin) {
          if (!selectedManagerFilter || selectedManagerFilter === 'ALL') {
            filteredMembers = users.filter(u => (u.status || u.role || '').toUpperCase() !== 'ADMIN');
          } else {
            const filterNorm = selectedManagerFilter.trim().toUpperCase();
            const subordinateIds = selectedManagerSubordinateIds;
            const subordinateUsernamesNorm = subordinateIds.map(id => (map[id] || '').trim().toUpperCase()).filter(Boolean);
            filteredMembers = users.filter(u =>
              (u.username || '').trim().toUpperCase() === filterNorm ||
              subordinateIds.includes(u.number) ||
              subordinateUsernamesNorm.includes((u.username || '').trim().toUpperCase())
            );
          }
        } else if (hasManagerPrivileges) {
          if (!selectedManagerFilter || selectedManagerFilter === 'ALL') {
            const mySubordinateUsernamesNorm = mySubordinateIds.map(id => (map[id] || '').trim().toUpperCase()).filter(Boolean);
            const loggedUserNameNorm = (loggedUser?.username || '').trim().toUpperCase();
            filteredMembers = users.filter(u =>
              (u.username || '').trim().toUpperCase() !== loggedUserNameNorm && (
                myAssignedUserNumbers.includes(u.number) ||
                myAssignedUserNumbers.includes(u.username) ||
                mySubordinateIds.includes(u.number) ||
                mySubordinateUsernamesNorm.includes((u.username || '').trim().toUpperCase())
              )
            );
          } else {
            const filterNorm = selectedManagerFilter.trim().toUpperCase();
            const subordinateIds = selectedManagerSubordinateIds;
            const subordinateUsernamesNorm = subordinateIds.map(id => (map[id] || '').trim().toUpperCase()).filter(Boolean);
            filteredMembers = users.filter(u =>
              (u.username || '').trim().toUpperCase() === filterNorm ||
              subordinateIds.includes(u.number) ||
              subordinateUsernamesNorm.includes((u.username || '').trim().toUpperCase())
            );
          }
        } else {
          // Team Leader or Business Associate sees their own team members
          filteredMembers = users.filter(u => 
            u.username !== loggedUser?.username && (
              myAssignedUserNumbers.includes(u.number) || 
              myAssignedUserNumbers.includes(u.username) || 
              mySubordinateIds.includes(u.number)
            )
          );
        }

        setTeamMembers(filteredMembers);
      })
      .catch(err => {
        console.error(err);
        setTeamGoal('0');
      });
  }, [isAdmin, loggedUser, selectedManagerFilter, hasSelectedManagerTeam, selectedManagerSubordinateIds.join(','), mySubordinateIds.join(','), globalTeams, myTeams.map(t => t.id).join(',')]);

  const [achievedData, setAchievedData] = useState({ daily: 0, weekly: 0, monthly: 0, all: 0 });
  const [ownAchievedData, setOwnAchievedData] = useState({ daily: 0, weekly: 0, monthly: 0, all: 0 });
  const [memberSalesData, setMemberSalesData] = useState({ daily: {}, weekly: {}, monthly: {}, all: {} });
  const [chartDataSets, setChartDataSets] = useState({ daily: dayData, weekly: weekData, monthly: monthData, all: monthData });
  const [metrics, setMetrics] = useState({
    todaySales: 0,
    weeklySales: 0,
    monthlySales: 0,
    allTimeSales: 0,
    pendingSales: 0,
    pendingCount: 0,
    todayTrial: 0,
    todayFollowUp: 0
  });

  const fetchDashboardData = () => {
    fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        let total = 0;
        let allTimeTotal = 0;
        let ownTotal = 0;
        let ownDailyTotal = 0;
        let ownWeeklyTotal = 0;
        let allTimeOwnTotal = 0;
        let dData = {};
        let wData = {};
        let mData = {};
        let aData = {};
        
        let tSales = 0;
        let wSales = 0;
        let mSales = 0;
        let allSales = 0;
        let pendingSalesAmt = 0;
        let pendingOrdersCount = 0;
        let tTrial = 0;
        let tFollowUp = 0;
        
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfWeek = startOfDay - (now.getDay() * 24 * 60 * 60 * 1000);
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        
        const endOfDay = startOfDay + 24 * 60 * 60 * 1000 - 1;
        const endOfWeek = startOfWeek + 7 * 24 * 60 * 60 * 1000 - 1;
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime() - 1;

        const parseTime = (val) => {
          if (!val) return 0;
          if (typeof val === 'number') return val > 100000 ? val : 0;
          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
            const [y, m, d] = val.split('-').map(Number);
            return new Date(y, m - 1, d, 12, 0, 0).getTime();
          }
          const t = new Date(val).getTime();
          return isNaN(t) ? 0 : t;
        };

        const safeData = Array.isArray(data) ? data : [];
        safeData.forEach(contact => {
          const cTime = parseTime(contact.executionDate) || 
                        parseTime(contact.approvedAt) || 
                        parseTime(contact.createdAt) || 
                        parseTime(contact.updatedAt) || 
                        (typeof contact.id === 'number' && contact.id > 100000 ? contact.id : 0) || 
                        Date.now();
          const empName = contact.assignedTo || 'Unknown';
          
          const mySubordinateUsernames = loggedUser ? (subordinateUsernamesMap[loggedUser.username] || []) : [];
          const hasManagerPrivileges = isAdmin || myTeams.length > 0;
          
          let isVisibleToUser = false;
          const assignedToNorm = (contact.assignedTo || '').trim().toUpperCase();

          if (isAdmin) {
            isVisibleToUser = true;
          } else {
            const mySubordinateUsernamesNorm = (subordinateUsernamesMap[loggedUser?.username] || []).map(u => u.trim().toUpperCase());
            const mySubordinateIdsNorm = mySubordinateIds.map(id => String(id).trim().toUpperCase());
            const loggedUserNameNorm = (loggedUser?.username || '').trim().toUpperCase();
            isVisibleToUser = (
              assignedToNorm === loggedUserNameNorm ||
              mySubordinateUsernamesNorm.includes(assignedToNorm) ||
              mySubordinateIdsNorm.includes(assignedToNorm)
            );
          }

          if (hasManagerPrivileges && selectedManagerFilter && selectedManagerFilter !== 'ALL') {
            const filterNorm = selectedManagerFilter.trim().toUpperCase();
            if (hasSelectedManagerTeam) {
              const selectedManagerSubordinateUsernames = subordinateUsernamesMap[selectedManagerFilter] || [];
              const subUsernamesNorm = selectedManagerSubordinateUsernames.map(u => u.trim().toUpperCase());
              const subIdsNorm = selectedManagerSubordinateIds.map(id => String(id).trim().toUpperCase());
              isVisibleToUser = (
                assignedToNorm === filterNorm ||
                subUsernamesNorm.includes(assignedToNorm) ||
                subIdsNorm.includes(assignedToNorm)
              );
            } else {
              isVisibleToUser = assignedToNorm === filterNorm;
            }
          }

          const statusNorm = (contact.status || '').trim().toUpperCase();
          const approvalNorm = (contact.approvalStatus || '').trim().toUpperCase();

          // Track pending sales orders
          if (statusNorm === 'SALES ORDER' && approvalNorm === 'PENDING') {
            const amt = Number(String(contact.amount).replace(/,/g, '')) || 0;
            if (isVisibleToUser) {
              pendingSalesAmt += amt;
              pendingOrdersCount++;
            }
          }

          // Any non-rejected sales order counts toward achieved performance
          if (statusNorm === 'SALES ORDER' && approvalNorm !== 'REJECTED' && contact.amount) {
            const amt = Number(String(contact.amount).replace(/,/g, '')) || 0;
            
            // Chart data: filtered when scope is 'team', unfiltered when 'all' (or if toggle is hidden)
            const isVisibleForChart = (chartViewScope === 'team' && showScopeToggle) ? isVisibleToUser : true;
            if (isVisibleForChart) {
              aData[empName] = (aData[empName] || 0) + amt;
              if (cTime >= startOfMonth && cTime <= endOfMonth) { mData[empName] = (mData[empName] || 0) + amt; }
              if (cTime >= startOfWeek && cTime <= endOfWeek) { wData[empName] = (wData[empName] || 0) + amt; }
              if (cTime >= startOfDay && cTime <= endOfDay) { dData[empName] = (dData[empName] || 0) + amt; }
            }

            // Filtered data for the KPI cards at the top
            if (isVisibleToUser) {
              allTimeTotal += amt;
              allSales += amt;
              if (cTime >= startOfMonth && cTime <= endOfMonth) {
                total += amt;
                mSales += amt;
              }
              if (cTime >= startOfWeek && cTime <= endOfWeek) { wSales += amt; }
              if (cTime >= startOfDay && cTime <= endOfDay) { tSales += amt; }
            }

            // Own achieved sales calculation
            if (contact.assignedTo && loggedUser?.username && contact.assignedTo.trim().toUpperCase() === loggedUser.username.trim().toUpperCase()) {
              allTimeOwnTotal += amt;
              if (cTime >= startOfMonth && cTime <= endOfMonth) {
                ownTotal += amt;
              }
              if (cTime >= startOfWeek && cTime <= endOfWeek) {
                ownWeeklyTotal += amt;
              }
              if (cTime >= startOfDay && cTime <= endOfDay) {
                ownDailyTotal += amt;
              }
            }
          }

          // Filtered data for Trial/Follow Up cards
          if (isVisibleToUser) {
            if (contact.status === 'FREE TRIAL' && cTime >= startOfDay && cTime <= endOfDay) tTrial++;
            if (contact.status === 'FOLLOW UP' && cTime >= startOfDay && cTime <= endOfDay) tFollowUp++;
          }
        });
        
        setAchievedData({
          daily: tSales,
          weekly: wSales,
          monthly: total,
          all: allTimeTotal
        });
        setOwnAchievedData({
          daily: ownDailyTotal,
          weekly: ownWeeklyTotal,
          monthly: ownTotal,
          all: allTimeOwnTotal
        });
        setMetrics({
          todaySales: tSales,
          weeklySales: wSales,
          monthlySales: mSales,
          allTimeSales: allSales,
          pendingSales: pendingSalesAmt,
          pendingCount: pendingOrdersCount,
          todayTrial: tTrial,
          todayFollowUp: tFollowUp
        });
        setMemberSalesData({
          daily: dData,
          weekly: wData,
          monthly: mData,
          all: aData
        });
        
        const formatTop5 = (dataObj) => {
          const sorted = Object.keys(dataObj).map(k => ({ name: k, revenue: dataObj[k] })).sort((a,b) => b.revenue - a.revenue).slice(0, 5);
          while (sorted.length < 5) {
             sorted.push({ name: `-`, revenue: 0 });
          }
          return sorted;
        };

        setChartDataSets({
          daily: formatTop5(dData),
          weekly: formatTop5(wData),
          monthly: formatTop5(mData),
          all: formatTop5(aData)
        });
      })
      .catch(err => console.error('Failed to fetch sales for dashboard', err));
  };

  useEffect(() => {
    fetchDashboardData();
    window.addEventListener('contactsUpdated', fetchDashboardData);
    const interval = setInterval(fetchDashboardData, 4000);
    return () => {
      window.removeEventListener('contactsUpdated', fetchDashboardData);
      clearInterval(interval);
    };
  }, [loggedUser, selectedManagerFilter, isAdmin, hasSelectedManagerTeam, selectedManagerSubordinateIds.join(','), mySubordinateIds.join(','), globalTeams, usersMap, chartViewScope, showScopeToggle]);

  const achieved = timeRange === 'daily' 
    ? achievedData.daily 
    : timeRange === 'weekly' 
      ? achievedData.weekly 
      : achievedData.monthly;

  const ownAchieved = timeRange === 'daily'
    ? ownAchievedData.daily
    : timeRange === 'weekly'
      ? ownAchievedData.weekly
      : ownAchievedData.monthly;

  let chartData;
  if (timeRange === 'daily') chartData = chartDataSets.daily;
  else if (timeRange === 'weekly') chartData = chartDataSets.weekly;
  else chartData = chartDataSets.monthly;

  const teamGoalNum = Number(String(teamGoal).replace(/,/g, '')) || 0;
  const remainingNum = Math.max(0, teamGoalNum - achieved);
  const percentage = teamGoalNum > 0 ? Math.round((achieved / teamGoalNum) * 100) : 0;
  const barPercentage = Math.min(100, percentage);

  // Resolve the "subject" user for OWN TARGET/ACHIEVED:
  // If a manager is selected from the dropdown, show their target/achieved.
  // Otherwise show the logged-in user's.
  const [selectedManagerUser, setSelectedManagerUser] = useState(null);
  useEffect(() => {
    if (selectedManagerFilter && selectedManagerFilter !== 'ALL') {
      fetch('/api/users')
        .then(res => res.json())
        .then(users => {
          const filterNorm = selectedManagerFilter.trim().toUpperCase();
          const found = users.find(u => (u.username || '').trim().toUpperCase() === filterNorm);
          setSelectedManagerUser(found || null);
        })
        .catch(() => setSelectedManagerUser(null));
    } else {
      setSelectedManagerUser(null);
    }
  }, [selectedManagerFilter]);

  const subjectUser = selectedManagerUser || loggedUser;
  const ownTargetStr = subjectUser?.target || '1,20,000';
  const ownTargetNum = Number(String(ownTargetStr).replace(/,/g, '')) || 0;
  const userRole = (loggedUser?.status || '').trim().toUpperCase();
  const selectedRole = (selectedManagerUser?.status || '').trim().toUpperCase();
  const managerRoles = ['TEAM LEADER', 'MANAGER', 'ASSISTANT MANAGER', 'JR. ASSISTANT MANAGER'];
  // Show OWN TARGET/ACHIEVED if: logged user is a manager role, OR a manager/TL is selected from dropdown
  const isTeamOrManager = managerRoles.includes(userRole) || (selectedManagerFilter && selectedManagerFilter !== 'ALL' && (managerRoles.includes(selectedRole) || hasSelectedManagerTeam));

  // Compute ownAchieved for the subject user (selected manager or self)
  const [ownAchievedDisplay, setOwnAchievedDisplay] = useState(0);
  useEffect(() => {
    if (selectedManagerUser) {
      // Recalculate achieved for the selected manager specifically
      fetch('/api/contacts?t=' + Date.now(), { cache: 'no-store' })
        .then(res => res.json())
        .then(data => {
          const now = new Date();
          const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const startOfWeek = startOfDay - (now.getDay() * 24 * 60 * 60 * 1000);
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
          
          const endOfDay = startOfDay + 24 * 60 * 60 * 1000 - 1;
          const endOfWeek = startOfWeek + 7 * 24 * 60 * 60 * 1000 - 1;
          const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime() - 1;

          const parseTime = (val) => {
            if (!val) return 0;
            if (typeof val === 'number') return val > 100000 ? val : 0;
            if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
              const [y, m, d] = val.split('-').map(Number);
              return new Date(y, m - 1, d, 12, 0, 0).getTime();
            }
            const t = new Date(val).getTime();
            return isNaN(t) ? 0 : t;
          };

          const subjectNameNorm = (selectedManagerUser.username || '').trim().toUpperCase();
          let total = 0;
          (Array.isArray(data) ? data : []).forEach(c => {
            const statusNorm = (c.status || '').trim().toUpperCase();
            const approvalNorm = (c.approvalStatus || '').trim().toUpperCase();
            if (statusNorm === 'SALES ORDER' && approvalNorm !== 'REJECTED' && c.amount) {
              const cTime = parseTime(c.executionDate) || parseTime(c.approvedAt) || parseTime(c.createdAt) || parseTime(c.updatedAt) || (typeof c.id === 'number' && c.id > 100000 ? c.id : 0) || Date.now();
              const isMatch = timeRange === 'daily' 
                ? (cTime >= startOfDay && cTime <= endOfDay)
                : timeRange === 'weekly'
                  ? (cTime >= startOfWeek && cTime <= endOfWeek)
                  : (cTime >= startOfMonth && cTime <= endOfMonth);
              if (isMatch) {
                if ((c.assignedTo || '').trim().toUpperCase() === subjectNameNorm) {
                  total += Number(String(c.amount).replace(/,/g, '')) || 0;
                }
              }
            }
          });
          setOwnAchievedDisplay(total);
        })
        .catch(() => setOwnAchievedDisplay(0));
    } else {
      setOwnAchievedDisplay(ownAchieved);
    }
  }, [selectedManagerUser, ownAchieved, timeRange]);

  return (
    <>
      <div className="p-6 sm:p-8 max-w-full mx-auto font-['Inter',sans-serif]">
      <div className="lead-terminal-header mb-8">
        <div className="terminal-title-area">
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">MARKET INSIGHTS</h1>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[var(--text-secondary,#94a3b8)] uppercase mt-1">REAL-TIME PERFORMANCE METRICS</div>
        </div>
      </div>
      
      {metrics.pendingCount > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-amber-500 font-bold">
            <AlertTriangle size={18} className="shrink-0" />
            <span>
              <strong>{metrics.pendingCount} Sales Order{metrics.pendingCount > 1 ? 's' : ''}</strong> (₹{metrics.pendingSales.toLocaleString('en-IN')}) pending Admin approval review.
            </span>
          </div>
          <NavLink to="/salesorder" className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black tracking-wider uppercase transition-all shrink-0 self-start sm:self-auto text-center">
            Review Orders →
          </NavLink>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 mb-8">
        <InsightCard title="TODAY SALES" value={`₹${metrics.todaySales.toLocaleString()}`} icon={Target} colorClass="blue" />
        <InsightCard title="WEEKLY SALES" value={`₹${metrics.weeklySales.toLocaleString()}`} icon={BarChart2} colorClass="indigo" />
        <InsightCard 
          title="MONTHLY SALES" 
          value={`₹${metrics.monthlySales.toLocaleString()}`} 
          icon={Award} 
          colorClass="green" 
        />
        <InsightCard title="TODAY'S TRIAL" value={metrics.todayTrial} icon={TrendingUp} colorClass="purple" />
        <InsightCard title="TODAY'S FOLLOW UP" value={metrics.todayFollowUp} icon={Crosshair} colorClass="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Section - Main Chart */}
        <div className="lg:col-span-2 p-6 sm:p-8 bg-[var(--bg-secondary,#111827)] rounded-2xl shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-500 shrink-0">
                <BarChart2 size={20} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold uppercase tracking-wider text-[var(--text-primary)]">TOP 5 EMPLOYEE PERFORMANCE</h3>
                <p className="text-xs font-semibold text-[var(--text-secondary,#94a3b8)] tracking-wider mt-1">
                  {(!showScopeToggle || chartViewScope === 'all')
                    ? 'COMPANY-WIDE — ALL TEAMS REVENUE'
                    : (selectedManagerFilter && selectedManagerFilter !== 'ALL'
                        ? `${selectedManagerFilter.toUpperCase()}'S TEAM — REVENUE ANALYSIS`
                        : 'MY TEAM — REVENUE ANALYSIS')}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              {/* Scope Switcher Toggle */}
              {showScopeToggle && (
                <div className="flex bg-[var(--bg-color,#090d16)] rounded-full p-1 border border-white/5">
                  <button 
                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider transition-all cursor-pointer ${
                      chartViewScope === 'team' ? 'border border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'text-[var(--text-secondary,#94a3b8)]'
                    }`}
                    onClick={() => setChartViewScope(prev => prev === 'team' ? 'all' : 'team')}
                  >
                    SWITCH
                  </button>
                </div>
              )}

              {/* Time Range Toggle */}
              <div className="flex bg-[var(--bg-color,#090d16)] rounded-full p-1 border border-[var(--border-color,rgba(255,255,255,0.08))]">
                <button 
                  className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    timeRange === 'daily' ? 'border border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'text-[var(--text-secondary,#94a3b8)]'
                  }`}
                  onClick={() => setTimeRange('daily')}
                >
                  DAILY
                </button>
                <button 
                  className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    timeRange === 'weekly' ? 'border border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'text-[var(--text-secondary,#94a3b8)]'
                  }`}
                  onClick={() => setTimeRange('weekly')}
                >
                  WEEKLY
                </button>
                <button 
                  className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    timeRange === 'monthly' ? 'border border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'text-[var(--text-secondary,#94a3b8)]'
                  }`}
                  onClick={() => setTimeRange('monthly')}
                >
                  THIS MONTH
                </button>
              </div>
            </div>
          </div>
          <div className="chart-wrapper" style={{ height: '350px', marginTop: '30px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barSize={40}>

                <XAxis dataKey="name" stroke="#475569" tick={{ fill: '#475569' }} tickLine={false} axisLine={false} />
                <YAxis stroke="#475569" tick={{ fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: 'var(--bg-secondary)', opacity: 0.4 }}
                  contentStyle={{ backgroundColor: 'var(--bg-color)', border: '1px solid var(--bg-secondary)', borderRadius: '8px', color: 'var(--text-primary)' }}
                />
                <Bar dataKey="revenue" fill="rgb(16, 186, 131)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Section - Targets */}
        <div className="flex flex-col gap-6">
          <div className="p-6 sm:p-8 bg-[var(--bg-secondary,#111827)] rounded-2xl flex flex-col gap-8 shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-500 shrink-0">
                <Target size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--text-secondary,#94a3b8)] tracking-wider uppercase">
                  {(hasManagerPrivileges && (!selectedManagerFilter || selectedManagerFilter === 'ALL')) || hasSelectedManagerTeam ? 'TEAM TARGET' : 'INDIVIDUAL TARGET'}
                </p>
                <h3 className="text-2xl font-black text-[var(--text-primary)] mt-1">Target</h3>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between items-end mb-3">
                <span className="text-xs font-bold text-[var(--text-primary)]">{percentage}% COMPLETED</span>
                <div className="text-right">
                  <p className="text-xs font-semibold text-[var(--text-secondary,#94a3b8)] mb-1">
                    {(hasManagerPrivileges && (!selectedManagerFilter || selectedManagerFilter === 'ALL')) || hasSelectedManagerTeam ? 'TEAM GOAL' : 'MY GOAL'}
                  </p>
                  <h4 className="text-lg font-extrabold text-emerald-500">₹{teamGoal}</h4>
                </div>
              </div>
              <div className="h-3 bg-emerald-500/25 dark:bg-emerald-900/40 rounded-full overflow-hidden border-2 border-emerald-500/60 shadow-xs">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500 shadow-[0_0_12px_rgba(16,185,129,0.7)]" 
                  style={{ width: `${barPercentage}%` }}
                ></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="p-6 bg-[var(--bg-secondary,#111827)] rounded-2xl flex flex-col gap-4 shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--text-primary,#fff)] uppercase">
                <Award size={18} className="text-emerald-500" />
                <span>ACHIEVED</span>
              </div>
              <h3 className="text-xl font-extrabold text-emerald-500">₹ {achieved.toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-6 bg-[var(--bg-secondary,#111827)] rounded-2xl flex flex-col gap-4 shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--text-primary,#fff)] uppercase">
                <Activity size={18} className="text-emerald-500" />
                <span>REMAINING</span>
              </div>
              <h3 className="text-xl font-extrabold text-emerald-500">₹ {remainingNum.toLocaleString('en-IN')}</h3>
            </div>
          </div>

          {isTeamOrManager && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mt-2">
              <div className="p-6 bg-[var(--bg-secondary,#111827)] rounded-2xl flex flex-col gap-4 shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--text-primary,#fff)] uppercase">
                  <Award size={18} className="text-emerald-500" />
                  <span>OWN ACHIEVED</span>
                </div>
                <h3 className="text-xl font-extrabold text-emerald-500">₹ {ownAchievedDisplay.toLocaleString('en-IN')}</h3>
              </div>
              <div className="p-6 bg-[var(--bg-secondary,#111827)] rounded-2xl flex flex-col gap-4 shadow-sm border border-[var(--border-color,rgba(255,255,255,0.08))]">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--text-primary,#fff)] uppercase">
                  <Activity size={18} className="text-emerald-500" />
                  <span>OWN REMAINING</span>
                </div>
                <h3 className="text-xl font-extrabold text-emerald-500">₹ {Math.max(0, ownTargetNum - ownAchievedDisplay).toLocaleString('en-IN')}</h3>
              </div>
            </div>
          )}
        </div>
      </div>

      {myTeams.length > 0 && (
        <div className="mt-6 p-6 rounded-2xl bg-[var(--bg-secondary,#111827)] border border-[var(--border-color,rgba(255,255,255,0.08))] shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-500 shrink-0">
              <Users size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)] tracking-wide">MY SQUAD OPERATIONS</h3>
              <p className="text-xs text-[var(--text-secondary,#94a3b8)]">
                Squad: <span className="text-emerald-400 font-bold">{myTeams.map(t => t.name).join(', ')}</span> | Commander: {loggedUser?.name || loggedUser?.username}
              </p>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--border-color,rgba(255,255,255,0.08))] text-[var(--text-secondary,#94a3b8)] text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-2">MEMBER NAME</th>
                  <th className="py-3 px-2">ROLE</th>
                  <th className="py-3 px-2">SIP EXTENSION</th>
                  <th className="py-3 px-2">TARGET GOAL</th>
                  <th className="py-3 px-2">ACHIEVED</th>
                  <th className="py-3 px-2">REMAINING</th>
                  <th className="py-3 px-2">PROGRESS</th>
                </tr>
              </thead>
              <tbody>
                {teamMembers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-6 px-2 text-center text-xs text-[var(--text-secondary,#94a3b8)] italic">
                      No members currently assigned to your squad.
                    </td>
                  </tr>
                ) : (
                  teamMembers.map(member => {
                    const targetVal = Number(String(member.target || '120000').replace(/,/g, '')) || 0;
                    const currentMemberSales = memberSalesData[timeRange] || memberSalesData.monthly || {};
                    const findMemberSales = (name, num) => {
                      if (!name && !num) return 0;
                      for (const [k, v] of Object.entries(currentMemberSales)) {
                        if (k && ((name && k.trim().toUpperCase() === name.trim().toUpperCase()) || (num && k.trim() === String(num).trim()))) {
                          return v;
                        }
                      }
                      return 0;
                    };
                    const achievedVal = findMemberSales(member.username, member.number);
                    const remainingVal = Math.max(0, targetVal - achievedVal);
                    const pct = targetVal > 0 ? Math.floor((achievedVal / targetVal) * 100) : 0;
                    const fillWidth = Math.min(100, pct);
                    
                    return (
                      <tr key={member.number} className="border-b border-[var(--border-color,rgba(255,255,255,0.05))] text-xs">
                        <td className="py-3.5 px-2 font-bold text-[var(--text-primary)]">{member.username}</td>
                        <td className="py-3.5 px-2 text-[var(--text-secondary,#94a3b8)]">{member.status || 'Business Associate'}</td>
                        <td className="py-3.5 px-2 text-[var(--text-secondary,#94a3b8)] font-mono">{member.extension || 'N/A'}</td>
                        <td className="py-3.5 px-2 text-[var(--text-primary)] font-bold">₹{targetVal.toLocaleString('en-IN')}</td>
                        <td className="py-3.5 px-2 text-emerald-500 font-bold">₹{achievedVal.toLocaleString('en-IN')}</td>
                        <td className="py-3.5 px-2 font-bold text-emerald-500">₹{remainingVal.toLocaleString('en-IN')}</td>
                        <td className="py-3.5 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-emerald-500/25 dark:bg-emerald-950/70 border border-emerald-500/30 rounded-full overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${fillWidth}%` }}></div>
                            </div>
                            <span className="text-[11px] font-bold text-[var(--text-secondary,#94a3b8)]">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  </>
  );
};

export default Dashboard;
