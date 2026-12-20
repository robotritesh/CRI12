import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = ({ 
  totalRecords, 
  recordsPerPage, 
  currentPage, 
  onPageChange, 
  onRecordsPerPageChange,
  pageSizeOptions = [10, 20, 50, 100, 1000000]
}) => {
  const totalPages = Math.max(1, Math.ceil(totalRecords / recordsPerPage));
  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * recordsPerPage + 1;
  const endRecord = Math.min(currentPage * recordsPerPage, totalRecords);

  const handlePrev = () => {
    if (currentPage > 1) onPageChange(currentPage - 1);
  };

  const handleNext = () => {
    if (currentPage < totalPages) onPageChange(currentPage + 1);
  };

  if (totalRecords === 0) return null;

  return (
    <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-[var(--bg-secondary)] border-t border-[var(--border-color)] w-full min-w-0 overflow-hidden">
      <div className="flex items-center gap-2 min-w-0 flex-1 truncate">
        <div className="relative shrink-0">
          <select 
            value={recordsPerPage} 
            onChange={(e) => {
              onRecordsPerPageChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="appearance-none bg-[var(--bg-surface,#1e293b)] border border-[var(--border-color)] text-[var(--text-primary)] pl-2.5 pr-6 py-1 rounded-full text-[11px] font-extrabold cursor-pointer outline-none focus:border-emerald-500"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt >= 100000 ? 'ALL' : opt}
              </option>
            ))}
          </select>
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] text-[var(--text-secondary)] pointer-events-none">▼</span>
        </div>
        <span className="hidden md:inline text-[10px] font-extrabold text-[var(--text-secondary)] tracking-wider uppercase shrink-0">RECORDS PER PAGE</span>
        <span className="text-[10px] font-extrabold text-[var(--text-secondary)] tracking-wider uppercase truncate">
          SHOWING {startRecord} - {endRecord} OF {totalRecords} RECORDS
        </span>
      </div>
      
      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        <button 
          className="w-7 h-7 rounded-full border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] bg-[var(--bg-surface,#1e293b)] hover:bg-[var(--bg-color)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
          onClick={handlePrev} 
          disabled={currentPage === 1}
          title="Previous page"
        >
          <ChevronLeft size={14} />
        </button>
        
        <div className="w-7 h-7 rounded-full bg-[#13b782] text-white flex items-center justify-center text-xs font-extrabold shadow-xs">
          {currentPage}
        </div>
        
        <button 
          className="w-7 h-7 rounded-full border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] bg-[var(--bg-surface,#1e293b)] hover:bg-[var(--bg-color)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
          onClick={handleNext} 
          disabled={currentPage === totalPages}
          title="Next page"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
