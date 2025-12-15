
import { SavedReport, DisputeRecord } from '../types';

const STORAGE_KEY = 'dispute_delta_history_v1';
const BACKUP_KEY = 'dispute_delta_history_backup_v1';

// Helper to generate ID if crypto is not available
const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

export const saveReport = (
  name: string,
  baseFileName: string,
  newFileName: string,
  anomalies: DisputeRecord[],
  aiAnalysis: string | null
): SavedReport | null => {
  // Calculate basic stats
  const totalValue = anomalies.reduce((acc, curr) => {
    const val = Number(String(curr.transactionAmount).replace(/[^0-9.-]+/g, ""));
    return acc + (isNaN(val) ? 0 : val);
  }, 0);

  // STRICT SANITIZATION:
  // We strip originalRow to ensure the JSON is as small as possible
  const cleanAnomalies = anomalies.map(record => ({
    cycle: String(record.cycle || ''),
    merchant: String(record.merchant || ''),
    dueDate: String(record.dueDate || ''),
    caseReference: String(record.caseReference || ''),
    reasonCode: String(record.reasonCode || ''),
    reasonCategory: String(record.reasonCategory || ''),
    transactionDate: String(record.transactionDate || ''),
    transactionAmount: record.transactionAmount,
    
    // New Fields
    datePost: String(record.datePost || ''),
    disputeAmount: record.disputeAmount,

    cardLast4: String(record.cardLast4 || ''),
    opayoMatch: record.opayoMatch || 'N/A',
    
    // Opayo Fields
    opayoReference: String(record.opayoReference || ''),
    bookingAddress: String(record.bookingAddress || ''),
    transAddress: String(record.transAddress || ''),

    // Penair Fields
    penairMatch: record.penairMatch || 'N/A',
    folderNumber: String(record.folderNumber || ''),
    travelDate: String(record.travelDate || ''),
    origin: String(record.origin || ''),
    destination: String(record.destination || ''),
    airlineCode: String(record.airlineCode || ''),
    invoiceDate: String(record.invoiceDate || ''),
    returnDate: String(record.returnDate || ''),
    emailId: String(record.emailId || '')
  }));

  // DUPLICATE CHECK:
  // Get existing reports to see if we just saved this exact one.
  let existing = getSavedReports();
  if (existing.length > 0) {
    const last = existing[0];
    if (
      last.baseFileName === baseFileName && 
      last.newFileName === newFileName && 
      last.summaryStats.count === cleanAnomalies.length
    ) {
      // Update the timestamp of the existing one to show it was just run
      const updatedLast = { ...last, timestamp: Date.now() };
      const otherReports = existing.slice(1);
      const reordered = [updatedLast, ...otherReports];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reordered));
        return updatedLast;
      } catch (e) {
        return last; // Fallback
      }
    }
  }

  const newReport: SavedReport = {
    id: generateId(),
    timestamp: Date.now(),
    name: name || `Analysis ${new Date().toLocaleDateString()}`,
    baseFileName,
    newFileName,
    anomalies: cleanAnomalies,
    aiAnalysis: null, 
    summaryStats: {
      count: cleanAnomalies.length,
      totalValue
    }
  };

  // ROBUST SAVE STRATEGY (Auto-Pruning)
  // If storage is full, we remove the oldest reports until the new one fits.
  
  // Start with the new list
  let currentList = [newReport, ...existing];
  const MAX_ITEMS = 50; // Hard limit on number of reports

  // Enforce max items first
  if (currentList.length > MAX_ITEMS) {
    currentList = currentList.slice(0, MAX_ITEMS);
  }

  const MAX_ROWS_FOR_HISTORY = 1000;

  while (currentList.length > 0) {
    try {
      const serialized = JSON.stringify(currentList);
      localStorage.setItem(STORAGE_KEY, serialized);
      // Verify save worked
      if (localStorage.getItem(STORAGE_KEY) !== serialized) {
         throw new Error("Verification failed");
      }
      return newReport;
    } catch (e) {
      // If quota exceeded, remove the LAST (oldest) item
      // BUT never remove the FIRST (newest) item we just added
      if (currentList.length <= 1) {
         // If we are down to just the new report and it still fails,
         // try truncating the anomalies in the new report itself as a last resort
         console.warn("Storage full even with single item. Truncating report...");
         newReport.anomalies = newReport.anomalies.slice(0, MAX_ROWS_FOR_HISTORY);
         newReport.isTruncated = true;
         currentList = [newReport];
         
         // If even truncated fails, we give up to avoid infinite loop
         try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(currentList));
            return newReport;
         } catch (finalErr) {
            throw new Error("Storage full: Cannot save report.");
         }
      }
      
      // Remove oldest
      currentList.pop();
    }
  }
  return null;
};

export const getSavedReports = (): SavedReport[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load history", e);
    return [];
  }
};

export const deleteReport = (id: string): SavedReport[] => {
  const reports = getSavedReports();
  const updated = reports.filter(r => r.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const renameReport = (id: string, newName: string): SavedReport[] => {
  const reports = getSavedReports();
  const updated = reports.map(r => r.id === id ? { ...r, name: newName } : r);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const clearAllReports = (): SavedReport[] => {
  // 1. Create Backup before clearing
  try {
    const currentData = localStorage.getItem(STORAGE_KEY);
    if (currentData) {
      localStorage.setItem(BACKUP_KEY, currentData);
    }
  } catch (e) {
    console.warn("Failed to create backup during clear", e);
  }

  // 2. Clear main storage
  localStorage.removeItem(STORAGE_KEY);
  
  // 3. Force return empty array
  return [];
};

export const restoreBackup = (): SavedReport[] => {
  try {
    const backup = localStorage.getItem(BACKUP_KEY);
    if (backup) {
      localStorage.setItem(STORAGE_KEY, backup);
      return JSON.parse(backup);
    }
  } catch (e) {
    console.error("Failed to restore backup", e);
  }
  return [];
};

export const checkBackupExists = (): boolean => {
  return !!localStorage.getItem(BACKUP_KEY);
};

// --- SYNC FEATURES ---

export const exportHistoryToJson = (): string => {
  const data = getSavedReports();
  return JSON.stringify(data, null, 2);
};

export const mergeExternalHistory = (jsonStr: string): SavedReport[] => {
  try {
    const imported: SavedReport[] = JSON.parse(jsonStr);
    if (!Array.isArray(imported)) throw new Error("Invalid format");

    const current = getSavedReports();
    const currentIds = new Set(current.map(r => r.id));
    
    let addedCount = 0;
    const merged = [...current];

    imported.forEach(report => {
      // Validate basic shape
      if (report.id && report.anomalies && !currentIds.has(report.id)) {
        merged.push(report);
        addedCount++;
      }
    });

    // Sort by timestamp desc
    merged.sort((a, b) => b.timestamp - a.timestamp);

    // Save
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch (e) {
    console.error("Import failed", e);
    throw e;
  }
};
