import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  Lock,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X
} from 'lucide-react';
import { useAuth, DEFAULT_SETTINGS } from '../AuthContext';
import { storageService } from '../services/storageService';
import {
  Branch,
  DailyData,
  FiscalYearBranchClosingSummary,
  FiscalYearClosureRecord,
  RemittanceType,
  SystemSettings
} from '../types';
import { getTodayBsDateStr, toNormalizedBsDateStr } from '../utils/backDateControl';
import {
  getEffectiveAuditLockCutoffBs,
  getFiscalYearRangeBs,
  getNepaliFiscalYearForDate,
  listSelectableFiscalYears
} from '../utils/fiscalYearLock';
import { ConfirmationModal } from './ConfirmationModal';
import { NepaliDatePicker } from './NepaliDatePicker';

interface FiscalYearManagementProps {
  branches?: Branch[];
}

const formatNpr = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safe);
};

const formatDateTime = (ts?: number): string => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
};

const computeBranchClosingSummary = (
  branch: Branch,
  dailyMap: Record<string, DailyData>,
  startDateBs: string,
  endDateBs: string
): FiscalYearBranchClosingSummary => {
  let recordedDays = 0;
  let lastDateBs = '';
  let fyInflow = 0;
  let fyOutflow = 0;

  let cumulativeDepositIn = 0;
  let cumulativeWithdrawOut = 0;
  let cumulativeOfficeIncome = 0;
  let cumulativeOfficeExpense = 0;
  let cumulativeRemSend = 0;
  let cumulativeRemReceive = 0;
  let cumulativeVaultNet = 0;

  Object.entries(dailyMap || {}).forEach(([dateKey, day]) => {
    if (!day) return;
    const bsDate = toNormalizedBsDateStr(day.date || dateKey);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bsDate)) return;

    // Only include entries on or before the target FY closing date
    if (bsDate > endDateBs) return;

    const inSelectedFy = bsDate >= startDateBs && bsDate <= endDateBs;
    if (inSelectedFy) {
      recordedDays += 1;
      if (!lastDateBs || bsDate > lastDateBs) {
        lastDateBs = bsDate;
      }
    }

    let dayDeposit = 0;
    let dayWithdraw = 0;
    let dayIncome = 0;
    let dayExpense = 0;
    let dayRemSend = 0;
    let dayRemReceive = 0;

    (day.transactions || []).forEach((tx) => {
      const amt = Number(tx?.amount) || 0;
      if (tx?.type === 'in') {
        dayDeposit += amt;
        cumulativeDepositIn += amt;
      } else {
        dayWithdraw += amt;
        cumulativeWithdrawOut += amt;
      }
    });

    (day.officeTransactions || []).forEach((ot) => {
      const amt = Number(ot?.amount) || 0;
      if (ot?.type === 'in') {
        dayIncome += amt;
        cumulativeOfficeIncome += amt;
      } else {
        dayExpense += amt;
        cumulativeOfficeExpense += amt;
      }
    });

    (day.remittances || []).forEach((r) => {
      const amt = Number(r?.amount) || 0;
      const rType = String(r?.type || '').toUpperCase();
      if (rType === 'SEND' || rType === RemittanceType.SEND.toUpperCase()) {
        dayRemSend += amt;
        cumulativeRemSend += amt;
      } else {
        dayRemReceive += amt;
        cumulativeRemReceive += amt;
      }
    });

    (day.vaultTransactions || []).forEach((vt) => {
      const amt = Number(vt?.amount) || 0;
      if (vt?.type === 'in') cumulativeVaultNet += amt;
      else if (vt?.type === 'out') cumulativeVaultNet -= amt;
    });

    if (inSelectedFy) {
      fyInflow += dayDeposit + dayIncome + dayRemSend + dayRemReceive;
      fyOutflow += dayWithdraw + dayExpense;
    }
  });

  const closingVaultBalance = cumulativeVaultNet;
  const closingTellerBalance =
    cumulativeDepositIn +
    cumulativeOfficeIncome +
    cumulativeRemSend +
    cumulativeRemReceive -
    (cumulativeWithdrawOut + cumulativeOfficeExpense + cumulativeVaultNet);

  return {
    branchId: branch.id,
    branchName: branch.name,
    lastDateBs: lastDateBs || '—',
    recordedDays,
    fyInflow,
    fyOutflow,
    closingVaultBalance,
    closingTellerBalance,
    totalCashInHand: closingVaultBalance + closingTellerBalance
  };
};

const FiscalYearManagement: React.FC<FiscalYearManagementProps> = ({ branches: propBranches }) => {
  const { user, isSuperAdmin, settings: authSettings, refreshSettings, branches: authBranches } = useAuth();

  const todayBs = useMemo(() => getTodayBsDateStr(), []);
  const currentCalendarFy = useMemo(() => getNepaliFiscalYearForDate(todayBs), [todayBs]);
  const selectableFiscalYears = useMemo(() => listSelectableFiscalYears(todayBs), [todayBs]);

  const effectiveBranches = useMemo<Branch[]>(() => {
    const source = propBranches && propBranches.length > 0 ? propBranches : authBranches;
    if (source && source.length > 0) return source;
    return [
      {
        id: 'main',
        name: 'Head Office',
        code: 'HO',
        location: '',
        createdAt: 0,
        status: 'Active'
      }
    ];
  }, [propBranches, authBranches]);

  const [localSettings, setLocalSettings] = useState<SystemSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...(authSettings || {})
  }));
  const [branchDailyData, setBranchDailyData] = useState<Record<string, Record<string, DailyData>>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedFy, setSelectedFy] = useState<string>(() => {
    const prevStart = Math.max(2075, currentCalendarFy.startYearBs - 1);
    const prevShort = String((prevStart + 1) % 100).padStart(2, '0');
    return `${prevStart}/${prevShort}`;
  });
  const [activeFyDraft, setActiveFyDraft] = useState<string>(
    () => authSettings?.activeFiscalYear || currentCalendarFy.fiscalYear
  );
  const [closingNotes, setClosingNotes] = useState<string>('');
  const [advanceActiveFyOnClose, setAdvanceActiveFyOnClose] = useState<boolean>(true);
  const [customCutoffDraft, setCustomCutoffDraft] = useState<string>(
    () => authSettings?.fiscalYearLockThroughDateBs || ''
  );

  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [certificateRecord, setCertificateRecord] = useState<FiscalYearClosureRecord | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'info';
    onConfirm: () => void;
  } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 6000);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const [latestSettings, ...branchPayloads] = await Promise.all([
        storageService.getSettings(),
        ...effectiveBranches.map(async (branch) => {
          const data = await storageService.getAllData(branch.id);
          return { branchId: branch.id, data: data || {} };
        })
      ]);

      const mergedSettings: SystemSettings = {
        ...DEFAULT_SETTINGS,
        ...(latestSettings || {})
      };
      setLocalSettings(mergedSettings);
      setActiveFyDraft(mergedSettings.activeFiscalYear || currentCalendarFy.fiscalYear);
      setCustomCutoffDraft(mergedSettings.fiscalYearLockThroughDateBs || '');

      const mapped: Record<string, Record<string, DailyData>> = {};
      branchPayloads.forEach((item) => {
        mapped[item.branchId] = item.data;
      });
      setBranchDailyData(mapped);
    } catch (error) {
      console.error('Failed to load Fiscal Year closing data:', error);
      showToast('error', 'Failed to load live branch balances for Fiscal Year preview.');
    } finally {
      setLoading(false);
    }
  }, [effectiveBranches, currentCalendarFy.fiscalYear, showToast]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const persistUpdatedSettings = useCallback(
    async (
      nextSettings: SystemSettings,
      auditAction: string,
      auditDetails: string
    ): Promise<void> => {
      await storageService.saveSettings(nextSettings);
      try {
        localStorage.setItem('ZEN_AUTH_SETTINGS', JSON.stringify(nextSettings));
        localStorage.setItem('saccos_db_settings', JSON.stringify(nextSettings));
      } catch {
        // Ignore storage quota issues
      }
      await storageService.saveLog(
        user?.id || user?.username || 'admin',
        auditAction,
        auditDetails
      );
      setLocalSettings(nextSettings);
      await refreshSettings();
      window.dispatchEvent(new Event('storage'));
    },
    [refreshSettings, user?.id, user?.username]
  );

  const selectedFyRange = useMemo(() => getFiscalYearRangeBs(selectedFy), [selectedFy]);

  const closures = useMemo<FiscalYearClosureRecord[]>(() => {
    const raw = Array.isArray(localSettings.fiscalYearClosures)
      ? localSettings.fiscalYearClosures
      : [];
    return [...raw].sort((a, b) => (b.endDateBs || '').localeCompare(a.endDateBs || ''));
  }, [localSettings.fiscalYearClosures]);

  const lockedClosures = useMemo(
    () => closures.filter((c) => c.status === 'LOCKED'),
    [closures]
  );

  const selectedFyExistingRecord = useMemo(
    () => closures.find((c) => c.fiscalYear === selectedFyRange.fiscalYear) || null,
    [closures, selectedFyRange.fiscalYear]
  );

  const isSelectedFyLocked = selectedFyExistingRecord?.status === 'LOCKED';

  const effectiveCutoffBs = useMemo(
    () => getEffectiveAuditLockCutoffBs(localSettings),
    [localSettings]
  );

  const previewSummaries = useMemo<FiscalYearBranchClosingSummary[]>(() => {
    return effectiveBranches.map((branch) =>
      computeBranchClosingSummary(
        branch,
        branchDailyData[branch.id] || {},
        selectedFyRange.startDateBs,
        selectedFyRange.endDateBs
      )
    );
  }, [effectiveBranches, branchDailyData, selectedFyRange.startDateBs, selectedFyRange.endDateBs]);

  const previewTotals = useMemo(() => {
    return previewSummaries.reduce(
      (acc, item) => ({
        recordedDays: acc.recordedDays + item.recordedDays,
        fyInflow: acc.fyInflow + item.fyInflow,
        fyOutflow: acc.fyOutflow + item.fyOutflow,
        closingVaultBalance: acc.closingVaultBalance + item.closingVaultBalance,
        closingTellerBalance: acc.closingTellerBalance + item.closingTellerBalance,
        totalCashInHand: acc.totalCashInHand + item.totalCashInHand
      }),
      {
        recordedDays: 0,
        fyInflow: 0,
        fyOutflow: 0,
        closingVaultBalance: 0,
        closingTellerBalance: 0,
        totalCashInHand: 0
      }
    );
  }, [previewSummaries]);

  const actorLabel = user?.fullName
    ? `${user.fullName} (${user.username})`
    : user?.username || 'Administrator';

  const handleSaveActiveFiscalYear = async () => {
    if (!activeFyDraft) return;
    setSaving(true);
    try {
      const nextSettings: SystemSettings = {
        ...localSettings,
        activeFiscalYear: activeFyDraft
      };
      await persistUpdatedSettings(
        nextSettings,
        'FISCAL_YEAR_ACTIVE_UPDATED',
        `Active Fiscal Year set to ${activeFyDraft} by ${actorLabel}.`
      );
      showToast('success', `Active Fiscal Year updated to ${activeFyDraft}.`);
    } catch (error) {
      console.error('Failed to update active fiscal year:', error);
      showToast('error', 'Failed to update Active Fiscal Year.');
    } finally {
      setSaving(false);
    }
  };

  const executeCloseAndLockFiscalYear = async () => {
    setConfirmState(null);
    setSaving(true);
    try {
      const now = Date.now();
      const closureRecord: FiscalYearClosureRecord = {
        id: selectedFyExistingRecord?.id || `fy_${selectedFyRange.startYearBs}_${now}`,
        fiscalYear: selectedFyRange.fiscalYear,
        startDateBs: selectedFyRange.startDateBs,
        endDateBs: selectedFyRange.endDateBs,
        status: 'LOCKED',
        lockedAt: now,
        lockedBy: actorLabel,
        notes: closingNotes.trim() || `Fiscal Year ${selectedFyRange.fiscalYear} closed and audit-locked.`,
        branchClosingSummary: previewSummaries
      };

      const remaining = (localSettings.fiscalYearClosures || []).filter(
        (c) => c.fiscalYear !== selectedFyRange.fiscalYear
      );
      const nextClosures = [closureRecord, ...remaining];

      const currentCutoff = String(localSettings.fiscalYearLockThroughDateBs || '').trim();
      const nextCutoff =
        !currentCutoff || selectedFyRange.endDateBs > currentCutoff
          ? selectedFyRange.endDateBs
          : currentCutoff;

      const nextSettings: SystemSettings = {
        ...localSettings,
        activeFiscalYear: advanceActiveFyOnClose
          ? selectedFyRange.nextFiscalYear
          : localSettings.activeFiscalYear || currentCalendarFy.fiscalYear,
        fiscalYearLockThroughDateBs: nextCutoff,
        fiscalYearClosures: nextClosures
      };

      await persistUpdatedSettings(
        nextSettings,
        'FISCAL_YEAR_LOCKED',
        `Closed & Audit-Locked Fiscal Year ${selectedFyRange.fiscalYear} (${selectedFyRange.startDateBs} to ${selectedFyRange.endDateBs}). Consolidated Cash-in-Hand: NPR ${formatNpr(previewTotals.totalCashInHand)}. Active FY: ${nextSettings.activeFiscalYear}.`
      );

      setActiveFyDraft(nextSettings.activeFiscalYear || currentCalendarFy.fiscalYear);
      setCustomCutoffDraft(nextCutoff);
      setClosingNotes('');
      setExpandedRecordId(closureRecord.id);
      showToast(
        'success',
        `Fiscal Year ${selectedFyRange.fiscalYear} has been closed and permanently audit-locked across all modules.`
      );
    } catch (error) {
      console.error('Failed to close fiscal year:', error);
      showToast('error', 'Failed to close & audit-lock Fiscal Year. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const requestCloseAndLock = () => {
    if (isSelectedFyLocked) {
      showToast('error', `Fiscal Year ${selectedFyRange.fiscalYear} is already audit-locked.`);
      return;
    }

    const advanceText = advanceActiveFyOnClose
      ? ` Active Fiscal Year will advance to ${selectedFyRange.nextFiscalYear}.`
      : '';

    setConfirmState({
      isOpen: true,
      title: `Close & Audit-Lock FY ${selectedFyRange.fiscalYear}`,
      message: `This will permanently archive all branch closing balances for ${selectedFyRange.fiscalYear} (${selectedFyRange.startDateBs} to ${selectedFyRange.endDateBs} BS) and block all additions, edits, or deletions on or before ${selectedFyRange.endDateBs} BS across every module—even when Back-Date Entry is enabled.${advanceText}`,
      confirmLabel: 'Confirm Audit-Lock',
      variant: 'danger',
      onConfirm: () => {
        void executeCloseAndLockFiscalYear();
      }
    });
  };

  const executeUnlockFiscalYear = async (record: FiscalYearClosureRecord) => {
    setConfirmState(null);
    if (!isSuperAdmin) {
      showToast('error', 'Only Super Admin can unlock or reopen an Audit-Locked Fiscal Year.');
      return;
    }

    setSaving(true);
    try {
      const now = Date.now();
      const updatedClosures: FiscalYearClosureRecord[] = (localSettings.fiscalYearClosures || []).map((item) =>
        item.id === record.id || item.fiscalYear === record.fiscalYear
          ? {
              ...item,
              status: 'OPEN',
              unlockedAt: now,
              unlockedBy: actorLabel
            }
          : item
      );

      let nextCutoff = String(localSettings.fiscalYearLockThroughDateBs || '').trim();
      if (nextCutoff === record.endDateBs) {
        // Recalculate cutoff from remaining locked fiscal years
        const remainingLockedEndDates = updatedClosures
          .filter((c) => c.status === 'LOCKED' && c.endDateBs)
          .map((c) => c.endDateBs)
          .sort();
        nextCutoff =
          remainingLockedEndDates.length > 0
            ? remainingLockedEndDates[remainingLockedEndDates.length - 1]
            : '';
      }

      const nextSettings: SystemSettings = {
        ...localSettings,
        fiscalYearLockThroughDateBs: nextCutoff,
        fiscalYearClosures: updatedClosures
      };

      await persistUpdatedSettings(
        nextSettings,
        'FISCAL_YEAR_UNLOCKED',
        `Super Admin (${actorLabel}) reopened Audit-Locked Fiscal Year ${record.fiscalYear}. Effective cutoff updated to ${nextCutoff || 'NONE'}.`
      );
      setCustomCutoffDraft(nextCutoff);
      showToast('success', `Fiscal Year ${record.fiscalYear} has been unlocked (reopened) for audit adjustment.`);
    } catch (error) {
      console.error('Failed to unlock fiscal year:', error);
      showToast('error', 'Failed to unlock Fiscal Year.');
    } finally {
      setSaving(false);
    }
  };

  const requestUnlockFiscalYear = (record: FiscalYearClosureRecord) => {
    if (!isSuperAdmin) {
      showToast('error', 'Only Super Admin can unlock a locked Fiscal Year.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: `Reopen Audit-Locked FY ${record.fiscalYear}`,
      message: `Are you sure you want to reopen Fiscal Year ${record.fiscalYear} (${record.startDateBs} to ${record.endDateBs} BS)? Staff with back-date permission will be able to modify entries in this period until you re-lock it. This action is recorded in Audit Logs.`,
      confirmLabel: 'Unlock Fiscal Year',
      variant: 'warning',
      onConfirm: () => {
        void executeUnlockFiscalYear(record);
      }
    });
  };

  const executeApplyCustomCutoff = async (cutoffValue: string) => {
    setConfirmState(null);
    setSaving(true);
    try {
      const normalized = cutoffValue ? toNormalizedBsDateStr(cutoffValue) : '';
      const nextSettings: SystemSettings = {
        ...localSettings,
        fiscalYearLockThroughDateBs: normalized
      };

      await persistUpdatedSettings(
        nextSettings,
        normalized ? 'AUDIT_CUTOFF_LOCK_UPDATED' : 'AUDIT_CUTOFF_LOCK_CLEARED',
        normalized
          ? `Audit-Lock Cutoff Date set through ${normalized} BS by ${actorLabel}.`
          : `Custom Audit-Lock Cutoff Date cleared by ${actorLabel}.`
      );
      setCustomCutoffDraft(normalized);
      showToast(
        'success',
        normalized
          ? `Audit-Lock Cutoff applied: all entries on or before ${normalized} BS are now locked.`
          : 'Custom Audit-Lock Cutoff cleared. (Locked Fiscal Year closures remain enforced.)'
      );
    } catch (error) {
      console.error('Failed to update custom audit cutoff:', error);
      showToast('error', 'Failed to update Audit-Lock Cutoff date.');
    } finally {
      setSaving(false);
    }
  };

  const requestApplyCustomCutoff = () => {
    const normalized = toNormalizedBsDateStr(customCutoffDraft);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      showToast('error', 'Please select a valid Nepali (BS) Cutoff Date first.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: 'Apply Audit-Lock Cutoff Date',
      message: `Lock all cooperative transactions and edits on or before ${normalized} BS across all modules? Even if Back-Date Entry is enabled, no user can alter records on or before ${normalized} BS.`,
      confirmLabel: 'Apply Cutoff Lock',
      variant: 'warning',
      onConfirm: () => {
        void executeApplyCustomCutoff(normalized);
      }
    });
  };

  const requestClearCustomCutoff = () => {
    if (!isSuperAdmin) {
      showToast('error', 'Only Super Admin can clear the Audit-Lock Cutoff Date.');
      return;
    }
    setConfirmState({
      isOpen: true,
      title: 'Clear Custom Audit Cutoff Date',
      message:
        'Remove the custom Audit-Lock Cutoff Date? Note: Any Fiscal Years marked as AUDIT-LOCKED in closure history will still remain strictly protected.',
      confirmLabel: 'Clear Cutoff',
      variant: 'warning',
      onConfirm: () => {
        void executeApplyCustomCutoff('');
      }
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-2 border-b border-slate-100 print:hidden">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-slate-900 text-amber-400 rounded-xl shadow-sm">
            <Lock size={18} />
          </div>
          <div>
            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 leading-none">
              Fiscal Year (आर्थिक वर्ष) Audit-Lock &amp; Closing
            </h3>
            <p className="text-[10px] font-bold text-slate-500 mt-1">
              Nepali Fiscal Year closing snapshots (Shrawan 1 – Ashadh End) &amp; strict system-wide audit freeze
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadWorkspaceData()}
          disabled={loading || saving}
          className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Recalculate Live Balances</span>
        </button>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold print:hidden ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle size={16} className="shrink-0 text-rose-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:bg-black/5 rounded-lg transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Status KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
        {/* Card 1: Current Nepali Date */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Current Nepali Calendar
            </span>
            <Calendar size={15} className="text-blue-600" />
          </div>
          <div className="text-lg font-black text-slate-900 tabular-nums">{todayBs} BS</div>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">
            Calendar FY:{' '}
            <span className="text-slate-800 font-black">{currentCalendarFy.fiscalYear}</span>{' '}
            ({currentCalendarFy.startDateBs} – {currentCalendarFy.endDateBs})
          </p>
        </div>

        {/* Card 2: Active Operating Fiscal Year */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Active Operating FY (चालु आ.व.)
            </span>
            <FileCheck2 size={15} className="text-emerald-600" />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={activeFyDraft}
              onChange={(e) => setActiveFyDraft(e.target.value)}
              disabled={saving}
              className="flex-1 h-9 bg-slate-50 border border-slate-200 rounded-xl px-2.5 text-xs font-black text-slate-900 outline-none focus:border-emerald-600 focus:bg-white cursor-pointer"
            >
              {selectableFiscalYears.map((fy) => (
                <option key={fy.fiscalYear} value={fy.fiscalYear}>
                  FY {fy.fiscalYear} ({fy.startDateBs} – {fy.endDateBs})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleSaveActiveFiscalYear()}
              disabled={saving || activeFyDraft === (localSettings.activeFiscalYear || currentCalendarFy.fiscalYear)}
              className="h-9 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Save
            </button>
          </div>
          <p className="text-[10px] font-semibold text-slate-500 mt-1.5">
            Official active FY shown across cooperative audit records.
          </p>
        </div>

        {/* Card 3: Audit-Lock Protection Status */}
        <div
          className={`rounded-2xl border p-4 shadow-xs ${
            effectiveCutoffBs
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-slate-50 border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              System Audit-Lock Status
            </span>
            {effectiveCutoffBs ? (
              <ShieldCheck size={16} className="text-amber-700" />
            ) : (
              <ShieldAlert size={16} className="text-slate-400" />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-sm font-black uppercase tracking-tight ${
                effectiveCutoffBs ? 'text-amber-900' : 'text-slate-700'
              }`}
            >
              {effectiveCutoffBs ? `Locked Through ${effectiveCutoffBs} BS` : 'No Audit Cutoff Active'}
            </span>
          </div>
          <p className="text-[10px] font-semibold text-slate-600 mt-1">
            {lockedClosures.length} Locked Fiscal Year{lockedClosures.length === 1 ? '' : 's'} • Overrides Back-Date Entry globally
          </p>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 print:hidden">
        {/* Left 2 Columns: Fiscal Year Closing Preview & Audit-Lock */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Lock size={14} className="text-rose-600" />
                <span>Fiscal Year Closing &amp; Audit-Lock Preview</span>
              </h4>
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                Verify per-branch closing Vault &amp; Teller positions before locking an Aarthik Barsa.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Target FY:
              </label>
              <select
                value={selectedFy}
                onChange={(e) => setSelectedFy(e.target.value)}
                className="h-9 bg-white border border-slate-300 rounded-xl px-3 text-xs font-black text-slate-900 outline-none focus:border-slate-900 cursor-pointer"
              >
                {selectableFiscalYears.map((fy) => {
                  const rec = closures.find((c) => c.fiscalYear === fy.fiscalYear);
                  const suffix = rec?.status === 'LOCKED' ? ' [LOCKED]' : rec?.status === 'OPEN' ? ' [REOPENED]' : '';
                  return (
                    <option key={fy.fiscalYear} value={fy.fiscalYear}>
                      FY {fy.fiscalYear}{suffix}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Selected FY Info Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                <div>
                  <span className="text-slate-500 font-semibold">Period:</span>{' '}
                  <span className="font-black text-slate-900 tabular-nums">
                    {selectedFyRange.startDateBs} to {selectedFyRange.endDateBs} BS
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold">Next FY Opening:</span>{' '}
                  <span className="font-black text-emerald-700 tabular-nums">
                    {selectedFyRange.nextFiscalYear} ({selectedFyRange.nextStartDateBs} BS)
                  </span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                  isSelectedFyLocked
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}
              >
                {isSelectedFyLocked ? 'AUDIT-LOCKED' : 'OPEN FOR CLOSING'}
              </span>
            </div>

            {/* Per-Branch Closing Balances Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[9.5px] font-black uppercase tracking-wider">
                      <th className="px-3.5 py-2.5">Branch</th>
                      <th className="px-3 py-2.5 text-center">FY Days</th>
                      <th className="px-3 py-2.5 text-center">Last Date (BS)</th>
                      <th className="px-3 py-2.5 text-right">FY Inflow</th>
                      <th className="px-3 py-2.5 text-right">FY Outflow</th>
                      <th className="px-3 py-2.5 text-right">Closing Vault</th>
                      <th className="px-3 py-2.5 text-right">Closing Teller</th>
                      <th className="px-3.5 py-2.5 text-right">Cash-in-Hand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-slate-400 font-bold">
                          Calculating live branch closing balances...
                        </td>
                      </tr>
                    ) : (
                      previewSummaries.map((row) => (
                        <tr key={row.branchId} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-3.5 py-2.5 font-black text-slate-900">
                            <div className="flex items-center gap-1.5">
                              <Building2 size={12} className="text-slate-400 shrink-0" />
                              <span>{row.branchName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-slate-600 tabular-nums">
                            {row.recordedDays}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono text-[11px] font-bold text-slate-600">
                            {row.lastDateBs}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                            {formatNpr(row.fyInflow)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-rose-700 tabular-nums">
                            {formatNpr(row.fyOutflow)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-800 tabular-nums">
                            {formatNpr(row.closingVaultBalance)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-800 tabular-nums">
                            {formatNpr(row.closingTellerBalance)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-black text-slate-950 tabular-nums">
                            {formatNpr(row.totalCashInHand)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {!loading && previewSummaries.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-100/90 border-t-2 border-slate-200 text-xs font-black text-slate-950">
                        <td className="px-3.5 py-2.5 uppercase tracking-wider">Consolidated Total</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{previewTotals.recordedDays}</td>
                        <td className="px-3 py-2.5 text-center text-[10px] text-slate-500">—</td>
                        <td className="px-3 py-2.5 text-right text-emerald-800 tabular-nums">
                          {formatNpr(previewTotals.fyInflow)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-rose-800 tabular-nums">
                          {formatNpr(previewTotals.fyOutflow)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatNpr(previewTotals.closingVaultBalance)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatNpr(previewTotals.closingTellerBalance)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-blue-900 tabular-nums">
                          NPR {formatNpr(previewTotals.totalCashInHand)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Balance Carry-Forward Clarification */}
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-[11px] text-blue-900 font-semibold leading-relaxed">
              <strong>Zero Double-Counting Carry-Forward:</strong> Vault &amp; Teller balances automatically roll forward into{' '}
              <span className="font-black">{selectedFyRange.nextStartDateBs} BS</span> (FY {selectedFyRange.nextFiscalYear}) from cumulative ledgers. Closing &amp; locking saves an immutable audit snapshot of these exact Ashadh-end balances for AGM &amp; external audit verification.
            </div>

            {/* Closing Remarks + Action */}
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 mb-1">
                  Audit / Closing Remarks (Optional — printed on Closing Certificate)
                </label>
                <input
                  type="text"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  disabled={isSelectedFyLocked || saving}
                  placeholder={`e.g. External Audit & Board Resolution approved for FY ${selectedFyRange.fiscalYear}`}
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-slate-900 disabled:opacity-50"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center space-x-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={advanceActiveFyOnClose}
                    onChange={(e) => setAdvanceActiveFyOnClose(e.target.checked)}
                    disabled={isSelectedFyLocked || saving}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>
                    Advance Active Fiscal Year to{' '}
                    <strong className="text-slate-950">{selectedFyRange.nextFiscalYear}</strong>
                  </span>
                </label>

                <button
                  type="button"
                  onClick={requestCloseAndLock}
                  disabled={isSelectedFyLocked || loading || saving}
                  className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[11px] font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Lock size={14} />
                  <span>
                    {isSelectedFyLocked
                      ? `FY ${selectedFyRange.fiscalYear} Already Locked`
                      : `Close & Audit-Lock FY ${selectedFyRange.fiscalYear}`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Custom Mid-Year Audit Cutoff Date */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <ShieldCheck size={14} className="text-amber-600" />
                <span>Custom Audit-Lock Cutoff Date</span>
              </h4>
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                Optional quarterly or half-yearly freeze (e.g. Poush End / Chaitra End).
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 font-semibold leading-relaxed">
                Any entry dated <strong>on or before</strong> the cutoff date (BS) cannot be added, modified, or deleted in Daily Cash, Settlement, Ledgers, Office Expenses, Micro-Finance, Insurance, HR, or Notices.
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Lock All Entries On/Before Date (BS)
                </label>
                <NepaliDatePicker
                  value={customCutoffDraft || todayBs}
                  onChange={setCustomCutoffDraft}
                  className="w-full"
                />
                <p className="text-[10px] font-semibold text-slate-500 mt-1.5">
                  Active custom cutoff:{' '}
                  <span className="font-black text-slate-800">
                    {localSettings.fiscalYearLockThroughDateBs || 'Not Set'}
                  </span>
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={requestApplyCustomCutoff}
                  disabled={saving || !customCutoffDraft}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Lock size={13} />
                  <span>Apply Audit-Lock Cutoff</span>
                </button>

                {localSettings.fiscalYearLockThroughDateBs && isSuperAdmin && (
                  <button
                    type="button"
                    onClick={requestClearCustomCutoff}
                    disabled={saving}
                    className="w-full py-2 px-4 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Unlock size={13} />
                    <span>Clear Custom Cutoff (Super Admin)</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 text-[10px] font-semibold text-slate-500">
            All lock &amp; unlock events are permanently logged in <strong>Admin Center → Logs</strong>.
          </div>
        </div>
      </div>

      {/* Fiscal Year Closure & Audit History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden print:hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
              Fiscal Year Closure &amp; Audit-Lock History
            </h4>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
              Permanent archive of closed Aarthik Barsa snapshots &amp; printable AGM Closing Certificates
            </p>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
            {closures.length} Record{closures.length === 1 ? '' : 's'}
          </span>
        </div>

        {closures.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-1.5">
            <p className="text-xs font-black text-slate-700 uppercase">No Fiscal Years Closed Yet</p>
            <p className="text-[11px] font-semibold text-slate-500 max-w-md mx-auto">
              Select a completed Nepali Fiscal Year above, verify each branch&apos;s Ashadh-end Vault and Teller balances, and click <strong>Close &amp; Audit-Lock</strong>.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {closures.map((record) => {
              const isExpanded = expandedRecordId === record.id;
              const isLocked = record.status === 'LOCKED';
              const branchRows = record.branchClosingSummary || [];
              const totalCash = branchRows.reduce((s, r) => s + (Number(r.totalCashInHand) || 0), 0);
              const totalVault = branchRows.reduce((s, r) => s + (Number(r.closingVaultBalance) || 0), 0);
              const totalTeller = branchRows.reduce((s, r) => s + (Number(r.closingTellerBalance) || 0), 0);

              return (
                <div key={record.id} className="p-4 sm:px-5 hover:bg-slate-50/40 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-slate-950">
                          FY {record.fiscalYear}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider ${
                            isLocked
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isLocked ? 'AUDIT-LOCKED' : 'REOPENED'}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-500">
                          {record.startDateBs} – {record.endDateBs} BS
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-600">
                        <span>
                          Locked by <strong className="text-slate-800">{record.lockedBy || 'Admin'}</strong> ({formatDateTime(record.lockedAt)})
                        </span>
                        {record.unlockedAt && (
                          <span className="text-amber-700">
                            Reopened by <strong>{record.unlockedBy || 'Super Admin'}</strong> ({formatDateTime(record.unlockedAt)})
                          </span>
                        )}
                      </div>
                      {record.notes && (
                        <p className="text-[11px] text-slate-500 italic">Note: {record.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-right mr-1">
                        <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                          Archived Cash-in-Hand
                        </div>
                        <div className="text-xs font-black text-slate-950 tabular-nums">
                          NPR {formatNpr(totalCash)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedRecordId(isExpanded ? null : record.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>Branches ({branchRows.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCertificateRecord(record)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors"
                      >
                        <Printer size={13} />
                        <span>Certificate</span>
                      </button>

                      {isLocked && isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => requestUnlockFiscalYear(record)}
                          disabled={saving}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <Unlock size={13} />
                          <span>Unlock</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Snapshot Breakdown */}
                  {isExpanded && branchRows.length > 0 && (
                    <div className="mt-3.5 border border-slate-200 rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="bg-slate-100 text-slate-600 text-[9.5px] font-black uppercase tracking-wider">
                              <th className="px-3 py-2">Branch</th>
                              <th className="px-3 py-2 text-center">Recorded Days</th>
                              <th className="px-3 py-2 text-center">Last Date (BS)</th>
                              <th className="px-3 py-2 text-right">FY Inflow</th>
                              <th className="px-3 py-2 text-right">FY Outflow</th>
                              <th className="px-3 py-2 text-right">Closing Vault</th>
                              <th className="px-3 py-2 text-right">Closing Teller</th>
                              <th className="px-3 py-2 text-right">Cash-in-Hand</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {branchRows.map((b) => (
                              <tr key={b.branchId}>
                                <td className="px-3 py-2 font-black text-slate-900">{b.branchName}</td>
                                <td className="px-3 py-2 text-center font-bold text-slate-600 tabular-nums">{b.recordedDays}</td>
                                <td className="px-3 py-2 text-center font-mono font-bold text-slate-600">{b.lastDateBs}</td>
                                <td className="px-3 py-2 text-right font-bold text-emerald-700 tabular-nums">{formatNpr(b.fyInflow)}</td>
                                <td className="px-3 py-2 text-right font-bold text-rose-700 tabular-nums">{formatNpr(b.fyOutflow)}</td>
                                <td className="px-3 py-2 text-right font-bold text-slate-800 tabular-nums">{formatNpr(b.closingVaultBalance)}</td>
                                <td className="px-3 py-2 text-right font-bold text-slate-800 tabular-nums">{formatNpr(b.closingTellerBalance)}</td>
                                <td className="px-3 py-2 text-right font-black text-slate-950 tabular-nums">{formatNpr(b.totalCashInHand)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-slate-50 border-t border-slate-200 font-black text-slate-950">
                              <td colSpan={5} className="px-3 py-2 uppercase tracking-wider text-right">
                                Archived Totals:
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatNpr(totalVault)}</td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatNpr(totalTeller)}</td>
                              <td className="px-3 py-2 text-right text-blue-900 tabular-nums">NPR {formatNpr(totalCash)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Printable Fiscal Year Closing Certificate Modal */}
      {certificateRecord && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-[9998] flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white w-full max-w-4xl rounded-2xl border border-slate-300 shadow-2xl overflow-hidden my-auto print:border-0 print:shadow-none print:max-w-none">
            {/* Modal Toolbar (Hidden when printing) */}
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2">
                <FileCheck2 size={16} className="text-emerald-400" />
                <span className="text-xs font-black uppercase tracking-wider">
                  Fiscal Year Closing &amp; Audit-Lock Certificate — FY {certificateRecord.fiscalYear}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCertificateRecord(null)}
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Printable Certificate Body */}
            <div className="p-8 space-y-6 text-slate-900">
              <div className="text-center border-b-2 border-slate-900 pb-4 space-y-1">
                <h2 className="text-lg font-black uppercase tracking-tight">
                  {localSettings.systemName || 'RATAULI SAVING & CREDIT COOPERATIVE LIMITED'}
                </h2>
                {localSettings.systemNameNp && (
                  <div className="text-sm font-bold text-slate-700">{localSettings.systemNameNp}</div>
                )}
                <div className="text-xs text-slate-600 font-semibold">
                  {localSettings.address || ''}
                  {localSettings.panNo ? ` • PAN: ${localSettings.panNo}` : ''}
                  {localSettings.registrationNo ? ` • Reg. No: ${localSettings.registrationNo}` : ''}
                </div>
                <div className="pt-2">
                  <span className="inline-block px-4 py-1 bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded">
                    Fiscal Year Closing &amp; Audit-Lock Summary (आर्थिक वर्ष बन्द प्रमाणपत्र)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Fiscal Year (आ.व.)</div>
                  <div className="font-black text-slate-950">{certificateRecord.fiscalYear}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Period (BS)</div>
                  <div className="font-black text-slate-950 tabular-nums">
                    {certificateRecord.startDateBs} – {certificateRecord.endDateBs}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Audit Status</div>
                  <div className="font-black text-rose-700 uppercase">{certificateRecord.status}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Locked On</div>
                  <div className="font-bold text-slate-800">{formatDateTime(certificateRecord.lockedAt)}</div>
                </div>
              </div>

              <table className="w-full text-left border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-[10px] font-black uppercase">
                    <th className="border border-slate-300 px-3 py-2">Branch</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">FY Days</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">Last Date (BS)</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">FY Inflow</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">FY Outflow</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">Closing Vault</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">Closing Teller</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Total Cash-in-Hand</th>
                  </tr>
                </thead>
                <tbody>
                  {(certificateRecord.branchClosingSummary || []).map((row) => (
                    <tr key={row.branchId}>
                      <td className="border border-slate-300 px-3 py-2 font-bold">{row.branchName}</td>
                      <td className="border border-slate-300 px-2 py-2 text-center tabular-nums">{row.recordedDays}</td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.lastDateBs}</td>
                      <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">{formatNpr(row.fyInflow)}</td>
                      <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">{formatNpr(row.fyOutflow)}</td>
                      <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">{formatNpr(row.closingVaultBalance)}</td>
                      <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">{formatNpr(row.closingTellerBalance)}</td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-black tabular-nums">{formatNpr(row.totalCashInHand)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-black">
                    <td colSpan={5} className="border border-slate-300 px-3 py-2 text-right uppercase">
                      Consolidated Closing Totals (NPR)
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">
                      {formatNpr(
                        (certificateRecord.branchClosingSummary || []).reduce(
                          (sum, r) => sum + (Number(r.closingVaultBalance) || 0),
                          0
                        )
                      )}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right tabular-nums">
                      {formatNpr(
                        (certificateRecord.branchClosingSummary || []).reduce(
                          (sum, r) => sum + (Number(r.closingTellerBalance) || 0),
                          0
                        )
                      )}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right tabular-nums">
                      {formatNpr(
                        (certificateRecord.branchClosingSummary || []).reduce(
                          (sum, r) => sum + (Number(r.totalCashInHand) || 0),
                          0
                        )
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {certificateRecord.notes && (
                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <strong>Audit Remarks:</strong> {certificateRecord.notes}
                </div>
              )}

              <div className="grid grid-cols-3 gap-8 pt-10 text-center text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-black text-slate-900">{certificateRecord.lockedBy || 'Prepared By'}</div>
                  <div className="text-[10px] font-semibold text-slate-500">Prepared &amp; Locked By</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-black text-slate-900">Chief Executive / Manager</div>
                  <div className="text-[10px] font-semibold text-slate-500">Verified By</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-black text-slate-900">Registered Auditor / Chairman</div>
                  <div className="text-[10px] font-semibold text-slate-500">Approved &amp; Audited By</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmState && (
        <ConfirmationModal
          isOpen={confirmState.isOpen}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          variant={confirmState.variant}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
};

export default FiscalYearManagement;
