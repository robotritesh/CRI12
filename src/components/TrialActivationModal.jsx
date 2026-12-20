import React, { useState } from 'react';
import { X, User, Phone, MapPin, Calendar, FileText } from 'lucide-react';

const TrialActivationModal = ({ isOpen, onClose, prefillData }) => {
  const userStr = sessionStorage.getItem('loggedUser');
  const currentUser = userStr ? JSON.parse(userStr) : null;
  const username = currentUser ? currentUser.username : 'unknown';

  const getToday = () => new Date().toISOString().split('T')[0];
  const getNextWeek = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  };

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    location: '',
    activationDate: getToday(),
    expirationDate: getNextWeek(),
    description: ''
  });

  React.useEffect(() => {
    if (isOpen && prefillData) {
      setFormData(prev => ({
        ...prev,
        id: prefillData.id,
        name: prefillData.name || '',
        phone: prefillData.phone || '',
        location: prefillData.location || '',
        description: prefillData.description || ''
      }));
    } else if (isOpen) {
      setFormData({
        name: '',
        phone: '',
        location: '',
        activationDate: getToday(),
        expirationDate: getNextWeek(),
        description: ''
      });
    }
  }, [isOpen, prefillData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.activationDate && !formData.expirationDate) {
      alert("Please select both Activation Date and Expiration Date before submitting.");
      return;
    }

    const payload = {
      name: formData.name,
      phone: formData.phone,
      location: formData.location,
      status: 'FREE TRIAL',
      executionDate: formData.activationDate,
      expirationDate: formData.expirationDate,
      description: formData.description,
      assignedTo: username,
      pool: 'PRIME'
    };

    const handleSave = (contactId) => {
      const url = contactId ? `/api/contacts/${contactId}` : '/api/contacts';
      const method = contactId ? 'PUT' : 'POST';

      fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactId ? payload : [payload])
      })
      .then(res => res.json())
      .then(data => {
        window.dispatchEvent(new CustomEvent('contactsUpdated'));
        onClose();
      })
      .catch(err => console.error("Error activating trial:", err));
    };

    if (formData.id) {
      handleSave(formData.id);
    } else {
      fetch('/api/contacts')
        .then(res => res.json())
        .then(contacts => {
          const cleanPhone = (formData.phone || '').replace(/\D/g, '');
          const existing = contacts.find(c => (c.phone || '').replace(/\D/g, '') === cleanPhone);
          if (existing) {
            handleSave(existing.id);
          } else {
            handleSave(null);
          }
        })
        .catch(() => handleSave(null));
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4">
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)]">
          <h2 className="text-base font-extrabold text-[var(--text-primary)] tracking-wide m-0">
            {formData.id ? 'EDIT FREE TRIAL' : 'ACTIVATE FREE TRIAL'}
          </h2>
          <button 
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 transition-all cursor-pointer" 
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <form className="p-6 space-y-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">ENTITY NAME</label>
              <div className="relative flex items-center">
                <User size={18} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="text" 
                  name="name" 
                  value={formData.name} 
                  onChange={handleChange} 
                  placeholder="Organization / Client Name" 
                  required 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">UPLINK NUMBER</label>
              <div className="relative flex items-center">
                <Phone size={18} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="text" 
                  name="phone" 
                  value={formData.phone} 
                  onChange={handleChange} 
                  placeholder="Contact Protocol" 
                  required 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">OPERATIONAL LOCATION</label>
              <div className="relative flex items-center">
                <MapPin size={18} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="text" 
                  name="location" 
                  value={formData.location} 
                  onChange={handleChange} 
                  placeholder="City/Region/Node" 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">ACTIVATION DATE *</label>
              <div className="relative flex items-center">
                <Calendar size={18} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="date" 
                  name="activationDate" 
                  value={formData.activationDate} 
                  min={new Date().toISOString().split('T')[0]} 
                  onChange={handleChange} 
                  required 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">EXPIRATION MARKER *</label>
              <div className="relative flex items-center">
                <Calendar size={18} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="date" 
                  name="expirationDate" 
                  value={formData.expirationDate} 
                  min={formData.activationDate || new Date().toISOString().split('T')[0]} 
                  onChange={handleChange} 
                  required 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">SESSION DESCRIPTION / NOTES</label>
              <div className="relative">
                <FileText size={18} className="absolute left-3.5 top-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <textarea 
                  name="description" 
                  value={formData.description} 
                  onChange={handleChange} 
                  placeholder="Enter trial context or technical parameters..." 
                  rows="3"
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                ></textarea>
              </div>
            </div>

          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-color)]">
            <button 
              type="button" 
              className="px-5 py-2.5 rounded-xl border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] hover:bg-white/5 transition-all cursor-pointer" 
              onClick={onClose}
            >
              CANCEL
            </button>
            <button 
              type="submit" 
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-500/30 transition-all cursor-pointer"
            >
              SUBMIT
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TrialActivationModal;
