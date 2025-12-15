
import React, { useState, useMemo, useRef } from 'react';
import { 
  LayoutGrid, 
  Search, 
  Trash2, 
  X as XIcon, 
  History,
  Archive,
  RotateCcw,
  List,
  Grid,
  Calendar,
  CreditCard,
  Plane,
  MapPin,
  Mail,
  AlertCircle,
  FileText,
  Download,
  Upload
} from 'lucide-react';
import { SavedReport, DisputeRecord } from '../types';
import { ResultTable } from './ResultTable';
import { exportHistoryToJson } from '../services/storageService';

interface HistorySidebarProps {
  isOpen: boolean;
  toggleSidebar: () => void;
  reports: SavedReport[];
  currentReportId: string | null;
  onLoad: (report: SavedReport) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newName: string) => void;
  onClearAll: () => void;
  canRestore?: boolean;
  onRestore?: () => void;
  onImport?: (file: File) => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  isOpen,
  toggleSidebar,
  reports,
  currentReportId,
  onLoad,
  onDelete,
  onRename,
  onClearAll,
  canRestore,
  onRestore,
  onImport
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Flatten ALL anomalies from ALL reports into one master list first
  const allMasterRecords = useMemo(() => {
    return reports.flatMap(report => 
      report.anomalies.map(record => ({
        ...record,
        // Add history context to the record
        importDate: new Date(report.timestamp).toLocaleDateString() + ' ' + new Date(report.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        sourceReport: report.name,
        // Store hidden metadata for filtering
        _baseFile: report.baseFileName,
        _newFile: report.newFileName,
        _ts: report.timestamp // Internal sort key
      }))
    ).sort((a, b) => b._ts - a._ts); // Sort Newest first
  }, [reports]);

  // 2. Filter the master list based on search term
  const filteredRecords = useMemo(() => {
    if (!searchTerm.trim()) return allMasterRecords;
    
    const term = searchTerm.toLowerCase().trim();
    
    return allMasterRecords.filter(record => 
      // Primary Request: Search Case Reference
      record.caseReference.toLowerCase().includes(term) ||
      // Context Search
      record.sourceReport.toLowerCase().includes(term) ||
      record._baseFile.toLowerCase().includes(term) ||
      record._newFile.toLowerCase().includes(term) ||
      // Extra Data Search
      record.merchant.toLowerCase().includes(term) ||
      record.cardLast4.includes(term)
    );
  }, [allMasterRecords, searchTerm]);

  const handleClearClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onClearAll();
  };

  const handleExport = () => {
    const jsonStr = exportHistoryToJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dispute_history_backup_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && onImport) {
      onImport(e.target.files[0]);
    }
    // Reset value to allow selecting same file again
    if (e.target) e.target.value = '';
  };

  const formatCurrency = (amount: any) => {
    const num = Number(String(amount).replace(/[^0-9.-]+/g, ""));
    return isNaN(num) ? '£0.00' : num.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' });
  };

  // Helper component for label-value pair
  const DataPoint = ({ label, value, icon, className, truncate }: { label: string, value: React.ReactNode, icon?: React.ReactNode, className?: string, truncate?: boolean }) => (
    <div className={`flex flex-col ${className || ''}`}>
      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">{label}</span>
      <div className={`flex items-center gap-1.5 text-xs font-medium text-gray-700 ${truncate ? 'overflow-hidden' : ''}`}>
        {icon}
        <span className={truncate ? 'truncate' : ''} title={typeof value === 'string' ? value : undefined}>{value || '-'}</span>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. ALWAYS VISIBLE LEFT STRIP */}
      <div className="fixed top-0 left-0 h-full w-20 bg-white border-r border-gray-200 flex flex-col items-center py-6 z-50 shadow-sm">
        <div className="mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-indigo-200 shadow-lg">
            <LayoutGrid size={20} />
          </div>
        </div>

        <button 
          type="button"
          onClick={toggleSidebar}
          className={`
            w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-200 mb-4
            ${isOpen 
              ? 'bg-indigo-100 text-indigo-700' 
              : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
            }
          `}
          title="Open History Dashboard"
        >
          <History size={24} />
        </button>

        {/* NEW EXPORT/IMPORT BUTTONS */}
        <div className="mt-auto flex flex-col gap-2 mb-4 items-center w-full px-2">
           <button 
             onClick={handleExport}
             className="w-10 h-10 flex items-center justify-center rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
             title="Download History (Export)"
           >
             <Download size={18} />
           </button>
           <button 
             onClick={handleImportClick}
             className="w-10 h-10 flex items-center justify-center rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
             title="Upload History (Import)"
           >
             <Upload size={18} />
           </button>
           <input 
             ref={fileInputRef}
             type="file" 
             accept=".json"
             className="hidden"
             onChange={handleFileChange}
           />
        </div>

        <div className="flex flex-col gap-4 items-center border-t border-gray-100 pt-4 w-full">
           <span className="text-[10px] font-bold text-gray-400 rotate-180" style={{ writingMode: 'vertical-rl' }}>
              V 1.9
           </span>
        </div>
      </div>

      {/* 2. FULL SCREEN DASHBOARD OVERLAY */}
      {isOpen && (
        <div className="fixed inset-0 left-20 z-40 bg-slate-50 animate-fade-in overflow-hidden flex flex-col">
          
          {/* Dashboard Header */}
          <div className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0 sticky top-0 z-50 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="bg-indigo-100 p-2 rounded-lg text-indigo-600">
                <Archive size={20} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">History Archive</h1>
                <p className="text-gray-500 text-xs">
                  {filteredRecords.length} records found across {reports.length} reports
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* View Toggle */}
              <div className="flex items-center bg-gray-100 rounded-lg p-1 mr-4">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white shadow text-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
                  title="Grid View"
                >
                  <Grid size={16} />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-md transition-all ${viewMode === 'table' ? 'bg-white shadow text-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
                  title="Table View"
                >
                  <List size={16} />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input 
                  type="text" 
                  placeholder="Search case ref, report..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-8 py-1.5 w-64 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
                {searchTerm && (
                  <button 
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
                    title="Clear search"
                  >
                    <XIcon size={12} />
                  </button>
                )}
              </div>
              
              {reports.length > 0 && (
                <button 
                  type="button"
                  onClick={handleClearClick}
                  className="relative z-50 flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer select-none active:scale-95"
                >
                  <Trash2 size={14} />
                  Clear All
                </button>
              )}

              <button 
                type="button"
                onClick={toggleSidebar}
                className="bg-gray-100 hover:bg-gray-200 p-2 rounded-lg text-gray-600 transition-colors"
              >
                <XIcon size={18} />
              </button>
            </div>
          </div>

          {/* MAIN CONTENT */}
          <div className="flex-1 overflow-hidden flex flex-col bg-slate-50">
             {filteredRecords.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                  <History size={64} className="mb-4 stroke-1 opacity-60" />
                  <p className="text-xl font-medium mb-4">
                    {searchTerm ? `No records found for "${searchTerm}"` : "No Data Available"}
                  </p>
                  
                  {canRestore && onRestore && !searchTerm && (
                    <button 
                      onClick={onRestore}
                      className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:scale-105 transition-all animate-bounce-in"
                    >
                      <RotateCcw size={20} />
                      Restore Deleted History
                    </button>
                  )}
                  
                  {!searchTerm && (
                     <p className="text-sm mt-4 text-gray-400 max-w-sm text-center">
                        Tip: Use the download <Download size={12} className="inline"/> icon on the sidebar to save your history or upload <Upload size={12} className="inline"/> to load history from another device.
                     </p>
                  )}
                </div>
             ) : (
               <div className="flex-1 overflow-auto p-6">
                  {viewMode === 'table' ? (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-w-[1000px]">
                        <div className="px-6 py-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between sticky top-0 z-20">
                            <h3 className="font-bold text-gray-700 flex items-center gap-2 text-sm">
                              <History size={16} className="text-indigo-500"/>
                              Master Data Table
                            </h3>
                            <span className="text-xs text-gray-500 bg-white border border-gray-200 px-2 py-1 rounded">
                              {filteredRecords.length} rows
                            </span>
                        </div>
                        <ResultTable data={filteredRecords} />
                    </div>
                  ) : (
                    // GRID VIEW - CREATIVE PROFESSIONAL BLOCKS
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6 pb-10">
                      {filteredRecords.map((record, idx) => (
                        <div key={`${record.caseReference}-${idx}`} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col overflow-hidden group">
                          
                          {/* Card Header: Identifiers & Financials */}
                          <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                            
                            {/* Merchant & Cycle - Explicitly Labeled */}
                            <div className="flex justify-between items-start mb-3">
                              <div className="flex flex-col overflow-hidden pr-2">
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">MERCHANT NAME</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-gray-800 truncate" title={record.merchant}>
                                      {record.merchant}
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-col items-end">
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">CYCLE</span>
                                <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 rounded border border-gray-200 whitespace-nowrap">
                                    {record.cycle}
                                </span>
                              </div>
                            </div>

                            {/* Case Ref & Transaction Amount */}
                            <div className="flex justify-between items-end mb-4">
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-0.5">CASE REFERENCE</span>
                                <h3 className="text-lg font-bold text-indigo-600 font-mono tracking-tight leading-none group-hover:text-indigo-700">
                                  {record.caseReference}
                                </h3>
                              </div>
                              <div className="text-right">
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-0.5">TRANS AMOUNT</span>
                                <span className="text-lg font-bold text-gray-900 leading-none">
                                  {formatCurrency(record.transactionAmount)}
                                </span>
                              </div>
                            </div>

                            {/* Secondary Financials: Dispute & Date Post */}
                            <div className="flex justify-between text-xs pt-3 border-t border-dotted border-gray-200">
                                <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block mb-0.5">DISPUTE AMT</span>
                                    <span className="text-red-600 font-bold font-mono">
                                      {record.disputeAmount ? formatCurrency(record.disputeAmount) : '-'}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block mb-0.5">DATE POSTED</span>
                                    <span className="text-gray-600 font-medium">
                                      {record.datePost || 'N/A'}
                                    </span>
                                </div>
                            </div>
                          </div>

                          {/* Card Body: Details */}
                          <div className="p-4 space-y-4 flex-1 bg-white">
                            
                            {/* STATUS ROW */}
                            <div className="flex justify-between border-b border-gray-50 pb-3 mb-1">
                                <DataPoint label="OPAYO STATUS" 
                                  value={
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border whitespace-nowrap ${record.opayoMatch === 'MATCH' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>
                                      {record.opayoMatch === 'MATCH' ? 'VERIFIED' : 'UNVERIFIED'}
                                    </span>
                                  } 
                                />
                                <div className="text-right">
                                  <DataPoint 
                                    className="items-end"
                                    label="CARD LAST 4" 
                                    icon={<CreditCard size={12} className="text-gray-400" />}
                                    value={<span className="font-mono">•••• {record.cardLast4}</span>}
                                  />
                                </div>
                            </div>

                            {/* REASON CODES */}
                            <div className="space-y-3">
                              <DataPoint 
                                label="REASON CODE" 
                                value={
                                  <span className="bg-gray-100 px-2 py-0.5 rounded border border-gray-200 font-mono text-xs text-gray-800">
                                    {record.reasonCode}
                                  </span>
                                } 
                              />
                              <DataPoint 
                                label="REASON CATEGORY" 
                                truncate={true}
                                value={record.reasonCategory}
                              />
                            </div>

                            {/* DATES GRID */}
                            <div className="grid grid-cols-2 gap-3 pt-2">
                              <DataPoint 
                                label="TRANS DATE" 
                                icon={<Calendar size={12} className="text-indigo-400" />}
                                value={record.transactionDate}
                              />
                              <DataPoint 
                                label="DUE DATE" 
                                icon={<AlertCircle size={12} className="text-red-400" />}
                                value={<span className="text-red-600">{record.dueDate}</span>}
                              />
                            </div>

                            {/* Enriched Data Section (Penair) */}
                            {(record.penairMatch === 'MATCH' || record.emailId) && (
                              <div className="mt-2 pt-3 border-t border-dashed border-gray-200 bg-gray-50/50 -mx-4 px-4 pb-2">
                                <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest mb-2 block text-center">— Travel & Contact —</span>
                                
                                {record.penairMatch === 'MATCH' && (
                                  <div className="grid grid-cols-2 gap-3 mb-2">
                                    <DataPoint label="AIRLINE" value={record.airlineCode} icon={<Plane size={12} />} />
                                    <DataPoint label="TRAVEL DATE" value={record.travelDate} />
                                    <DataPoint label="ORIGIN" value={record.origin} />
                                    <DataPoint label="DESTINATION" value={record.destination} />
                                  </div>
                                )}
                                
                                {record.emailId && (
                                  <DataPoint 
                                    label="CUSTOMER EMAIL" 
                                    icon={<Mail size={12} className="text-gray-400" />}
                                    truncate={true}
                                    value={record.emailId}
                                  />
                                )}
                              </div>
                            )}

                             {/* Address */}
                             {record.bookingAddress && (
                                <div className="pt-2 border-t border-gray-100">
                                   <DataPoint 
                                      label="BOOKING ADDRESS"
                                      icon={<MapPin size={12} className="text-gray-400" />}
                                      value={<span className="line-clamp-2 leading-tight text-[10px]">{record.bookingAddress}</span>}
                                   />
                                </div>
                             )}
                          </div>

                          {/* Card Footer: Metadata */}
                          <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex justify-between items-center">
                            <div className="flex flex-col">
                                <span className="text-[9px] font-bold text-gray-400 uppercase">SOURCE FILE</span>
                                <div className="flex items-center gap-1.5 truncate max-w-[150px]">
                                  <FileText size={10} className="text-gray-400"/>
                                  <span className="truncate text-[10px] text-gray-500" title={record.sourceReport}>{record.sourceReport}</span>
                                </div>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] font-bold text-gray-400 uppercase">IMPORTED</span>
                                <span className="text-[10px] text-gray-500">{record.importDate.split(' ')[0]}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
               </div>
             )}
          </div>

        </div>
      )}
    </>
  );
};
