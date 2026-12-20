import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ShieldCheck, FileText, Upload, BookOpen, ArrowUpFromLine, FileCheck, Trash2, Eye } from 'lucide-react';

const Policies = () => {
  const outletContext = useOutletContext() || {};
  let loggedUser = outletContext.loggedUser;
  if (!loggedUser) {
    const userStr = sessionStorage.getItem('loggedUser');
    if (userStr) {
      try { loggedUser = JSON.parse(userStr); } catch (e) {}
    }
  }
  const isAdmin = loggedUser?.role?.toUpperCase() === 'ADMIN' || loggedUser?.status?.toUpperCase() === 'ADMIN';

  const [selectedFile, setSelectedFile] = useState(null);
  const [title, setTitle] = useState('');
  const fileInputRef = useRef(null);

  const [guidelines, setGuidelines] = useState([]);

  useEffect(() => {
    fetch('/api/policies?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setGuidelines(data);
      })
      .catch(err => console.error('Error fetching policies', err));
  }, []);

  const saveGuidelines = (newGuidelines) => {
    setGuidelines(newGuidelines);
    fetch('/api/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newGuidelines)
    }).catch(e => {
      alert('Storage limit exceeded! Cannot save this PDF. Try a smaller file.');
    });
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'application/pdf') {
        setSelectedFile(file);
      } else {
        alert('Please select a PDF file.');
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'application/pdf') {
        setSelectedFile(file);
      } else {
        alert('Please drop a PDF file.');
      }
    }
  };

  const handleExecuteImport = () => {
    if (!title.trim() || !selectedFile) {
      alert('Please provide a guideline title and select a PDF file.');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64Data = e.target.result;
      const newGuideline = {
        id: Date.now(),
        title: title,
        fileName: selectedFile.name,
        fileSize: (selectedFile.size / 1024 / 1024).toFixed(2) + ' MB',
        fileData: base64Data,
        date: new Date().toLocaleDateString()
      };
      
      saveGuidelines([newGuideline, ...guidelines]);
      setTitle('');
      setSelectedFile(null);
    };
    reader.readAsDataURL(selectedFile);
  };

  const deleteGuideline = (id, title) => {
    if (window.confirm(`Are you sure you want to delete "${title || 'this guideline'}"?`)) {
      saveGuidelines(guidelines.filter(g => g.id !== id));
    }
  };

  const viewPdf = (base64Data) => {
    try {
      const base64 = base64Data.split(',')[1];
      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], {type: 'application/pdf'});
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (e) {
      alert('Failed to open PDF.');
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-wider text-[var(--text-primary)]">Company Guidelines</h1>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 tracking-widest uppercase mt-1">
            <ShieldCheck size={16} className="text-emerald-500" />
            <span>Official System Protocols and Records</span>
          </div>
        </div>
        
        <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-extrabold uppercase tracking-widest">
          {guidelines.length} Active Protocol{guidelines.length !== 1 ? 's' : ''}
        </div>
      </div>
      
      <div className={`grid gap-6 ${isAdmin ? 'grid-cols-1 lg:grid-cols-[360px_1fr]' : 'grid-cols-1'}`}>
        {isAdmin && (
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-6 flex flex-col gap-5 shadow-sm h-fit">
            <div className="flex items-center gap-2.5 text-xs font-black uppercase tracking-widest text-[var(--text-primary)] border-b border-[var(--border-color)] pb-4">
              <FileText size={18} className="text-emerald-500" />
              <span>Upload Company Guideline</span>
            </div>
            
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Guideline Title</label>
              <input 
                type="text" 
                placeholder="Enter Guideline Name..." 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full py-2.5 px-3.5 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Import Source (PDF)</label>
              <input 
                type="file" 
                accept=".pdf" 
                ref={fileInputRef} 
                className="hidden" 
                onChange={handleFileChange} 
              />
              <div 
                className="border-2 border-dashed border-[var(--border-color)] hover:border-emerald-500 rounded-xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors bg-white/[0.01] hover:bg-emerald-500/5 text-center"
                onClick={() => fileInputRef.current.click()}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                {selectedFile ? (
                  <>
                    <FileCheck size={28} className="text-emerald-500" />
                    <div>
                      <div className="text-xs font-bold text-emerald-500 break-all">{selectedFile.name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</div>
                    </div>
                  </>
                ) : (
                  <>
                    <Upload size={28} className="text-slate-400" />
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">Drop PDF Guideline</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider mt-1">Select from file explorer</div>
                    </div>
                  </>
                )}
              </div>
            </div>
            
            <button 
              type="button"
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black rounded-xl text-xs tracking-widest uppercase flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/20 active:scale-[0.98] cursor-pointer" 
              onClick={handleExecuteImport}
            >
              <ArrowUpFromLine size={16} />
              <span>Execute Import</span>
            </button>
          </div>
        )}
        
        <div className="w-full">
          {guidelines.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-12 flex flex-col items-center justify-center text-center gap-4 text-slate-500">
              <BookOpen size={48} className="text-slate-600" />
              <p className="text-xs font-bold tracking-widest uppercase max-w-sm">No company guidelines currently deployed in the records</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {guidelines.map(g => (
                <div 
                  key={g.id} 
                  className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                      <FileText size={24} />
                    </div>
                    <div>
                      <h3 className="m-0 text-base font-extrabold text-[var(--text-primary)] tracking-wide">{g.title}</h3>
                      <div className="text-xs text-slate-400 flex flex-wrap gap-2 items-center mt-1">
                        <span className="truncate max-w-[180px]">{g.fileName}</span>
                        <span>•</span>
                        <span>{g.fileSize}</span>
                        <span>•</span>
                        <span>{g.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                    <button 
                      onClick={() => viewPdf(g.fileData)} 
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>View PDF</span>
                    </button>
                    {isAdmin && (
                      <button 
                        onClick={() => deleteGuideline(g.id, g.title)}
                        className="px-4 py-2 bg-rose-500/20 hover:bg-rose-500 text-rose-400 hover:text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Policies;
