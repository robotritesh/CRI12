import React, { useState, useEffect } from 'react';
import { X, Calendar, DollarSign, FileText } from 'lucide-react';

const CreateSalesOrderModal = ({ isOpen, onClose, onSave, initialData }) => {
  const [formData, setFormData] = useState({
    name: '',
    number: '',
    location: '',
    amount: '',
    paymentMode: 'Half and Half',
    executionDate: '',
    transactionId: '',
    description: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const todayDate = new Date().toISOString().split('T')[0];
      if (initialData) {
        setFormData({
          ...initialData,
          name: initialData.name || '',
          number: initialData.number || initialData.phone || '',
          location: initialData.location || '',
          amount: initialData.amount !== undefined ? initialData.amount : '',
          executionDate: initialData.executionDate || todayDate,
          paymentMode: initialData.paymentMode || 'Half and Half',
          description: initialData.description || ''
        });
      } else {
        setFormData({
          name: '', 
          number: '', 
          location: '', 
          amount: '', 
          paymentMode: 'Half and Half', 
          executionDate: todayDate, 
          transactionId: '', 
          description: ''
        });
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await onSave(formData);
    } catch (err) {
      console.error('Save error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4">
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)]">
          <h2 className="text-base font-extrabold text-[var(--text-primary)] tracking-wide m-0">
            {formData.id ? 'EDIT SALES ORDER' : 'CREATE SALES ORDER'}
          </h2>
          <button 
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 transition-all cursor-pointer" 
            onClick={onClose} 
            disabled={isSubmitting}
          >
            <X size={20} />
          </button>
        </div>

        <form className="p-6 space-y-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">NAME</label>
              <input 
                type="text" 
                name="name" 
                value={formData.name} 
                onChange={handleChange} 
                placeholder="Name" 
                required 
                className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">NUMBER</label>
              <input 
                type="text" 
                name="number" 
                value={formData.number} 
                onChange={handleChange} 
                placeholder="9999988888" 
                required 
                className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">OPERATIONAL LOCATION</label>
              <input 
                type="text" 
                name="location" 
                value={formData.location} 
                onChange={handleChange} 
                placeholder="Address / Site" 
                className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">AMOUNT</label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-xs font-bold text-[var(--text-secondary)]">₹</span>
                <input 
                  type="number" 
                  name="amount" 
                  value={formData.amount} 
                  onChange={handleChange} 
                  placeholder="0.00" 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-8 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">PAYMENT MODE</label>
              <select 
                name="paymentMode" 
                value={formData.paymentMode} 
                onChange={handleChange}
                className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 cursor-pointer transition-all"
              >
                <option value="Half and Half">Half and Half</option>
                <option value="Full Payment">Full Payment</option>
                <option value="Sharing">Sharing</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">EXECUTION / ORDER DATE</label>
              <div className="relative flex items-center">
                <Calendar size={16} className="absolute left-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <input 
                  type="date" 
                  name="executionDate" 
                  value={formData.executionDate} 
                  onChange={handleChange} 
                  className="w-full bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">DESCRIPTION</label>
              <div className="relative">
                <FileText size={16} className="absolute left-3.5 top-3.5 text-[var(--text-secondary)] pointer-events-none" />
                <textarea 
                  name="description" 
                  value={formData.description} 
                  onChange={handleChange} 
                  placeholder="Enter order details..." 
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
              disabled={isSubmitting}
            >
              CANCEL
            </button>
            <button 
              type="submit" 
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-500/30 transition-all cursor-pointer disabled:opacity-50" 
              disabled={isSubmitting}
            >
              {isSubmitting ? 'SAVING...' : 'SAVE'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateSalesOrderModal;
