import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Briefcase, User, Lock, Edit2, CheckCircle, Save, X, Zap, Calendar, GraduationCap, Circle, MapPin, Target, ArrowLeft } from 'lucide-react';

const Profile = () => {
  const navigate = useNavigate();
  const [loggedUser] = useState(() => {
    const userStr = sessionStorage.getItem('loggedUser');
    return userStr ? JSON.parse(userStr) : { username: 'Admin', status: 'Admin' };
  });

  const [viewUser, setViewUser] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState({
    reportingTo: '',
    department: '',
    joiningDate: '',
    qualification: '',
    panNumber: '',
    aadharNumber: '',
    fathersName: '',
    mothersName: '',
    dob: '',
    personalEmail: '',
    emergencyNumber: '',
    address: ''
  });

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const queryUsername = searchParams.get('username');
    const targetUsername = queryUsername || loggedUser.number || loggedUser.username;

    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(users => {
        const found = users.find(u => u.number === targetUsername || u.username === targetUsername);
        if (found) {
          setViewUser(found);
          if (found.profileData) {
            setProfileData(found.profileData);
          } else {
            setProfileData({
              reportingTo: '',
              department: '',
              joiningDate: '',
              qualification: '',
              panNumber: '',
              aadharNumber: '',
              fathersName: '',
              mothersName: '',
              dob: '',
              personalEmail: '',
              emergencyNumber: '',
              address: ''
            });
          }
        } else {
          setViewUser({
            username: loggedUser.username,
            number: loggedUser.number || loggedUser.username,
            status: loggedUser.status || 'Admin',
            password: loggedUser.password || '******',
            extension: loggedUser.extension || 'N/A'
          });
          const savedProfile = localStorage.getItem('userProfileData');
          if (savedProfile) {
            setProfileData(JSON.parse(savedProfile));
          }
        }
      })
      .catch(err => {
        console.error("Failed to load users:", err);
        setViewUser({
          username: loggedUser.username,
          number: loggedUser.number || loggedUser.username,
          status: loggedUser.status || 'Admin',
          password: loggedUser.password || '******',
          extension: loggedUser.extension || 'N/A'
        });
        const savedProfile = localStorage.getItem('userProfileData');
        if (savedProfile) {
          setProfileData(JSON.parse(savedProfile));
        }
      });
  }, [loggedUser]);

  const handleProfileChange = (e) => {
    setProfileData({ ...profileData, [e.target.name]: e.target.value });
  };

  const toggleEdit = () => {
    if (isEditing) {
      const searchParams = new URLSearchParams(window.location.search);
      const queryUsername = searchParams.get('username');
      const targetUsername = queryUsername || viewUser?.number || viewUser?.username || loggedUser.number || loggedUser.username;

      fetch('/api/users/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: targetUsername, profileData })
      })
        .then(res => res.json())
        .then(result => {
          if (result.success) {
            alert("Profile saved successfully!");
            localStorage.setItem('userProfileData', JSON.stringify(profileData));
          } else {
            alert("Failed to save profile on server: " + (result.message || ''));
          }
        })
        .catch(err => {
          console.error("Failed to save profile:", err);
          alert("Error saving profile. Backend connection failed.");
        });
    }
    setIsEditing(!isEditing);
  };

  const [passwords, setPasswords] = useState({ newPassword: '', confirmPassword: '' });

  const handlePasswordChange = (e) => {
    setPasswords({ ...passwords, [e.target.name]: e.target.value });
  };

  const handleUpdatePassword = (e) => {
    e.preventDefault();
    if (!passwords.newPassword) {
      alert("Please enter a new password!");
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      alert("Passwords don't match!");
      return;
    }
    
    const targetUsername = viewUser?.number || viewUser?.username || loggedUser.number || loggedUser.username;

    fetch('/api/users/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: targetUsername, password: passwords.newPassword })
    })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          alert("Password updated successfully!");
          
          if (targetUsername === loggedUser.number || targetUsername === loggedUser.username) {
            const updatedLoggedUser = { ...loggedUser, password: passwords.newPassword };
            sessionStorage.setItem('loggedUser', JSON.stringify(updatedLoggedUser));
          }

          setViewUser(prev => prev ? { ...prev, password: passwords.newPassword } : null);
          setPasswords({ newPassword: '', confirmPassword: '' });
        } else {
          alert("Failed to update password on server: " + (result.message || ''));
        }
      })
      .catch(err => {
        console.error("Error updating password:", err);
        alert("An error occurred. Make sure the backend server is running.");
      });
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto text-[var(--text-primary)]">
      {/* Top Header Card */}
      <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-6 lg:p-8 flex flex-wrap justify-between items-center gap-6 mb-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-6">
          <button className="p-2.5 bg-[var(--bg-color)] hover:bg-slate-500/10 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl transition-colors cursor-pointer" title="Back to Panel" onClick={() => navigate(-1)}>
            <ArrowLeft size={22} />
          </button>
          <div className="w-20 h-20 bg-[#13b782]/10 border border-[#13b782]/20 text-[#13b782] text-4xl font-black flex items-center justify-center rounded-2xl relative shrink-0 shadow-inner">
            {(viewUser?.username || loggedUser.username).charAt(0).toUpperCase()}
            <div className="absolute -bottom-1 -right-1 bg-[#13b782] text-white rounded-full p-0.5 border-2 border-[var(--bg-secondary,#1e293b)] flex items-center justify-center">
              <CheckCircle size={14} />
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{(viewUser?.status || loggedUser.status).toUpperCase()}</span>
              <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-color)]">EXTENSION: {viewUser?.extension || viewUser?.number || loggedUser.extension || loggedUser.number || 'N/A'}</span>
            </div>
            <h1 className="text-3xl font-black italic m-0 text-[var(--text-primary)]">{viewUser?.username || loggedUser.username}</h1>
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold mt-2">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]"><Shield size={14} /> {viewUser?.status || loggedUser.status}</span>
              <span className="flex items-center gap-1.5 text-rose-400"><Lock size={14} /> PW: {viewUser?.password || loggedUser.password || '******'}</span>
              {viewUser?.target && <span className="flex items-center gap-1.5 text-blue-400"><Target size={14} /> Target: {viewUser.target}</span>}
            </div>
          </div>
        </div>
        <div>
          {(loggedUser.status.toUpperCase() === 'ADMIN' || !!sessionStorage.getItem('adminSession')) && (
            <button className={`py-2.5 px-5 rounded-xl text-xs font-black tracking-wider uppercase flex items-center gap-2 transition-all cursor-pointer shadow-md ${isEditing ? 'bg-emerald-600 text-white shadow-emerald-500/30' : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'}`} onClick={toggleEdit}>
              {isEditing ? (
                <><Save size={16} /> SAVE PROFILE</>
              ) : (
                <><Edit2 size={16} /> EDIT PROFILE</>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Work Information */}
          <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-[var(--border-color)]">
              <Briefcase size={20} className="text-[#13b782]" />
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)] m-0 tracking-wider uppercase">WORK INFORMATION</h2>
                <p className="text-[10px] text-[var(--text-secondary)] m-0 uppercase font-bold mt-0.5">YOUR OFFICIAL WORK DETAILS AND DEPARTMENT INFO</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><Briefcase size={10} /> REPORTING TO</label>
                {isEditing ? <input type="text" name="reportingTo" value={profileData.reportingTo} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.reportingTo || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><Zap size={10} /> DEPARTMENT</label>
                {isEditing ? <input type="text" name="department" value={profileData.department} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.department || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><Calendar size={10} /> JOINING DATE</label>
                {isEditing ? <input type="date" name="joiningDate" value={profileData.joiningDate} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.joiningDate || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><GraduationCap size={10} /> QUALIFICATION</label>
                {isEditing ? <input type="text" name="qualification" value={profileData.qualification} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.qualification || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><Circle size={6} /> PAN NUMBER</label>
                {isEditing ? <input type="text" name="panNumber" value={profileData.panNumber} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.panNumber || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><Circle size={6} /> AADHAR NUMBER</label>
                {isEditing ? <input type="text" name="aadharNumber" value={profileData.aadharNumber} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.aadharNumber || '--'}</span>}
              </div>
            </div>
          </div>

          {/* Personal Details */}
          <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-[var(--border-color)]">
              <User size={20} className="text-[#13b782]" />
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)] m-0 tracking-wider uppercase">PERSONAL DETAILS</h2>
                <p className="text-[10px] text-[var(--text-secondary)] m-0 uppercase font-bold mt-0.5">BASIC PERSONAL AND CONTACT INFORMATION</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">FATHER'S NAME</label>
                {isEditing ? <input type="text" name="fathersName" value={profileData.fathersName} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.fathersName || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">MOTHER'S NAME</label>
                {isEditing ? <input type="text" name="mothersName" value={profileData.mothersName} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.mothersName || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">DATE OF BIRTH</label>
                {isEditing ? <input type="date" name="dob" value={profileData.dob} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.dob || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">PERSONAL EMAIL</label>
                {isEditing ? <input type="email" name="personalEmail" value={profileData.personalEmail} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.personalEmail || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">EMERGENCY NUMBER</label>
                {isEditing ? <input type="text" name="emergencyNumber" value={profileData.emergencyNumber} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.emergencyNumber || '--'}</span>}
              </div>
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-[var(--bg-color,#0f172a)]/50 border border-[var(--border-color)]/50">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] flex items-center gap-1 uppercase"><MapPin size={10} /> ADDRESS</label>
                {isEditing ? <input type="text" name="address" value={profileData.address} onChange={handleProfileChange} className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500" /> : <span className="text-xs font-semibold">{profileData.address || '--'}</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          {/* Account Security */}
          <div className="bg-[var(--bg-secondary,#1e293b)] border border-[var(--border-color)] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-[var(--border-color)]">
              <Lock size={20} className="text-rose-400" />
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)] m-0 tracking-wider uppercase">ACCOUNT SECURITY</h2>
                <p className="text-[10px] text-[var(--text-secondary)] m-0 uppercase font-bold mt-0.5">UPDATE AND MANAGE YOUR ACCOUNT PASSWORD</p>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium mb-5 leading-relaxed">
              Important: Keep your account safe. We recommend changing your password regularly to protect your profile.
            </div>
            
            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-3.5">
              <div className="relative flex items-center">
                <Lock size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                <input 
                  type="password" 
                  name="newPassword"
                  placeholder="NEW PASSWORD" 
                  value={passwords.newPassword}
                  onChange={handlePasswordChange}
                  className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-slate-500 outline-none focus:border-emerald-500 transition-colors"
                  required
                />
              </div>
              <div className="relative flex items-center">
                <Lock size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                <input 
                  type="password" 
                  name="confirmPassword"
                  placeholder="RE-ENTER PASSWORD" 
                  value={passwords.confirmPassword}
                  onChange={handlePasswordChange}
                  className="w-full bg-[var(--bg-color,#0f172a)] border border-[var(--border-color)] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-slate-500 outline-none focus:border-emerald-500 transition-colors"
                  required
                />
              </div>
              <button type="submit" className="w-full py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-black tracking-widest uppercase transition-all shadow-md shadow-rose-500/20 cursor-pointer mt-2">
                UPDATE PASSWORD
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
