import React, { useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';

const ChangePassword = () => {
  const { loggedUser, setLoggedUser } = useOutletContext();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match!");
      return;
    }

    if (loggedUser) {
      const updatedUser = { ...loggedUser, password: newPassword };
      
      // Update loggedUser locally
      if (setLoggedUser) {
        setLoggedUser(updatedUser);
      }
      sessionStorage.setItem('loggedUser', JSON.stringify(updatedUser));
      
      // Update in crm_users array if it exists
      const usersStr = localStorage.getItem('crm_users');
      if (usersStr) {
        let users = JSON.parse(usersStr);
        users = users.map(u => u.username === loggedUser.username ? { ...u, password: newPassword } : u);
        localStorage.setItem('crm_users', JSON.stringify(users));
      }

      alert("Password updated successfully!");
      navigate('/');
    } else {
      alert("No active user found!");
    }
  };

  return (
    <div className="flex justify-center w-full py-8">
      <div className="bg-[var(--bg-secondary)] rounded-2xl p-8 max-w-md w-full border border-[var(--border-color)] shadow-2xl">
        <div className="flex items-center gap-3 mb-2 text-[var(--text-primary)]">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <Lock size={20} />
          </div>
          <h2 className="m-0 text-xl font-black tracking-wider uppercase">Account Security</h2>
        </div>
        <p className="text-xs font-semibold text-slate-400 tracking-wider uppercase mb-5">
          Update and manage your account password
        </p>
        
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-xl text-xs font-medium mb-6 leading-relaxed flex items-start gap-2">
          <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-500" />
          <span>Keep your account safe. We recommend changing your password regularly to protect your profile.</span>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative">
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="password"
              className="w-full py-3 px-4 pl-11 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] text-sm tracking-wider uppercase placeholder:text-slate-500 placeholder:normal-case transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              placeholder="NEW PASSWORD"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="relative">
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="password"
              className="w-full py-3 px-4 pl-11 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] text-sm tracking-wider uppercase placeholder:text-slate-500 placeholder:normal-case transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              placeholder="RE-ENTER PASSWORD"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button 
            type="submit" 
            className="w-full py-3.5 px-6 mt-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black rounded-xl text-xs tracking-widest uppercase transition-all shadow-lg shadow-emerald-500/25 active:scale-[0.98] cursor-pointer"
          >
            UPDATE PASSWORD
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChangePassword;
