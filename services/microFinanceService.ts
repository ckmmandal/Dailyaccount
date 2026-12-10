import NepaliDate from 'nepali-date-converter';
import { supabase } from './supabase';
import { assertDayNotEnded } from '../utils/dayEndLock';

export interface MFCenter {
  id: string;
  code: string;
  name: string;
  location: string;
  branch: string;
  meetingDay: string; // e.g. "Day 15th"
  status: 'ACTIVE' | 'INACTIVE';
  fieldOfficer?: string;
  contactNo?: string;
  createdAt: string;
}

export interface MFSamuhGroup {
  id: string;
  code: string;
  name: string;
  centerId: string;
  centerName: string;
  place: string;
  membersCount: number;
  meetingDay: string;
  status: 'ACTIVE' | 'INACTIVE';
  leaderName?: string;
  leaderMobile?: string;
  createdAt: string;
}

export interface MFMember {
  id: string;
  memberId: string;
  name: string;
  citizenshipNo: string;
  mobile: string;
  gender: 'Female' | 'Male' | 'Other';
  branch: string;
  centerId: string;
  centerName: string;
  samuhId: string;
  samuhName: string;
  role: 'Leader' | 'Secretary' | 'Treasurer' | 'Member';
  savingsAccountNo: string;
  address: string;
  joinedDate: string;
  status: 'ACTIVE' | 'INACTIVE';
  totalSavings: number;
  activeLoanAmount: number;
  photoUrl?: string;
  createdAt: string;
}

export interface MFSavingsRecord {
  id: string;
  memberId: string;
  accountNo: string;
  name: string;
  groupName: string;
  centerName: string;
  date: string; // e.g. "2026-11-10"
  dateBs?: string;
  amount: number;
  savingType: 'Normal Saving' | 'Recurring Saving' | 'Compulsory' | 'Optional' | 'Fixed Deposit' | string;
  status: 'ACTIVE' | 'MATURED' | 'CLOSED' | 'INACTIVE' | 'PAID' | 'DUE' | 'PENDING';
  periodYears?: number; // Default 6 years
  maturityDateBs?: string; // BS YYYY-MM-DD auto-calculated from dateBs + periodYears
  collectedBy?: string;
  createdBy?: string;
  createdByName?: string;
  receiptNo?: string;
  remarks?: string;
  createdAt: string;
}

export interface MFLoanRecord {
  id: string;
  memberId: string;
  accountNo: string;
  name: string;
  centerName: string;
  groupName: string;
  loanDate: string;
  loanDateBs?: string;
  loanAmount: number;
  remainingAmount: number;
  installmentAmount: number;
  totalInstallments: number;
  paidInstallments: number;
  interestRate: number; // percentage e.g. 14
  status: 'ACTIVE' | 'MATURED' | 'CLOSED';
  loanProduct: string; // e.g. "General Group Loan"
  maturityDate: string;
  closedDate?: string;   // AD YYYY-MM-DD when loan was closed
  closedDateBs?: string; // BS YYYY-MM-DD when loan was closed
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
}

export interface MFCollectionSheet {
  id: string;
  centerId: string;
  centerName: string;
  groupId: string;
  groupName: string;
  year: string;
  month: string;
  day: string;
  dateDisplay: string;
  status: 'GENERATED' | 'COLLECTED' | 'PENDING';
  totalCompulsorySaving: number;
  totalOptionalSaving: number;
  totalLoanPrincipal: number;
  totalLoanInterest: number;
  totalExpected: number;
  totalCollected: number;
  memberCount: number;
  collectedBy?: string;
  createdAt: string;
}

export interface MFSignatureSheetMember {
  memberId: string;
  name: string;
  role?: string;
  savingsAmount: number;
  loanAmount: number;
  dueAmount?: number;
  microLoanDate?: string;
  microLoanPrincipal?: number;
  microLoanKista?: number;
  microLoanAmount?: number;
  emergencyLoanDate?: string;
  emergencyLoanPrincipal?: number;
  emergencyLoanKista?: number;
  emergencyLoanAmount?: number;
  signature?: string;
}

export interface MFSignatureSheet {
  id: string;
  sheetNo: string;
  centerId: string;
  centerName: string;
  groupId: string;
  groupName: string;
  dateBs: string;
  location: string;
  branchName: string;
  branchAddress: string;
  members: MFSignatureSheetMember[];
  totalMembers: number;
  totalSavings: number;
  totalLoans: number;
  totalDue?: number;
  officerName: string;
  createdAt: string;
}

export interface MFDepositSheetRow {
  memberId: string;
  name: string;
  savingAmount: number;
  loanAmount: number;
  totalAmount: number;
  savedAt?: string;
}

export interface MFDepositSheet {
  id: string;
  sheetNo: string;
  year: string;
  month: string;
  day: string;
  dateBs: string;
  dateDisplay: string;
  centerId: string;
  centerName: string;
  groupId: string;
  groupName: string;
  location: string;
  branchName: string;
  employeeName: string;
  rows: MFDepositSheetRow[];
  totalSaving: number;
  totalLoan: number;
  grandTotal: number;
  createdAt: string;
  updatedAt?: string;
}

export interface MFSettings {
  interestRateDefault: number;
  compulsorySavingDefault: number;
  meetingFrequency: 'Monthly' | 'Bi-Weekly' | 'Weekly';
  penaltyPerDayLate: number;
  loanSchemes: { id: string; name: string; rate: number; maxLimit: number; maxMonths: number }[];
  fieldOfficers: string[];
}

export interface MFIdCardSettings {
  selectedTemplateId?: string;
  cardSide?: 'front' | 'back' | 'both';
  customPrimaryColor?: string;
  regdNo?: string;
  panNumber?: string;
  orgNameNp?: string;
  orgName?: string;
  orgAddress?: string;
  orgPhone?: string;
  orgWebsite?: string;
  cardTitle?: string;
  isManualDateOverride?: boolean;
  issueDate?: string;
  validUntil?: string;
  signatoryTitle?: string;
  signatoryPhotoUrl?: string;
  showMobile?: boolean;
  showCitizenship?: boolean;
  showBranch?: boolean;
  showBarcode?: boolean;
  showQrCode?: boolean;
  showCutMarks?: boolean;
  updatedAt?: string;
}

const STORAGE_KEYS = {
  CENTERS: 'ratauli_mf_centers_v1',
  GROUPS: 'ratauli_mf_groups_v1',
  MEMBERS: 'ratauli_mf_members_v1',
  SAVINGS: 'ratauli_mf_savings_v1',
  LOANS: 'ratauli_mf_loans_v1',
  CLOSED_LOANS: 'ratauli_mf_closed_loans_v1',
  SHEETS: 'ratauli_mf_sheets_v1',
  SIGNATURE_SHEETS: 'ratauli_mf_signature_sheets_v1',
  DEPOSIT_SHEETS: 'ratauli_mf_deposit_sheets_v1',
  SETTINGS: 'ratauli_mf_settings_v1',
  ID_CARD_SETTINGS: 'ratauli_mf_id_card_settings_v1',
};

const NEPALI_MONTHS_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const toEnglishDigits = (val: string): string => {
  const np = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return String(val || '').replace(/[०-९]/g, d => String(np.indexOf(d)));
};

export const normalizeBsDate = (raw?: string): string => {
  if (!raw) return '';
  const cleaned = toEnglishDigits(raw).trim();
  // Match YYYY-M-D or YYYY/M/D
  const slashOrDash = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (slashOrDash) {
    const [, y, m, d] = slashOrDash;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // Match "2083 Kartik 1"
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 3 && /^\d{4}$/.test(parts[0])) {
    const mIdx = NEPALI_MONTHS_EN.findIndex(m => m.toLowerCase() === parts[1].toLowerCase());
    if (mIdx >= 0) {
      const mStr = String(mIdx + 1).padStart(2, '0');
      const dStr = String(parseInt(parts[2], 10) || 1).padStart(2, '0');
      return `${parts[0]}-${mStr}-${dStr}`;
    }
  }
  return cleaned;
};

export const buildBsDateFromParts = (year: string, monthName: string, day: string): string => {
  const y = toEnglishDigits(year || '2083').trim();
  const mIdx = NEPALI_MONTHS_EN.findIndex(m => m.toLowerCase() === (monthName || '').trim().toLowerCase());
  const mNum = mIdx >= 0 ? mIdx + 1 : 1;
  const dNum = parseInt(toEnglishDigits(day || '1'), 10) || 1;
  return `${y}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
};

export const getTodayBsDate = (): string => {
  try {
    const nep = new NepaliDate();
    const y = nep.getYear();
    const m = String(nep.getMonth() + 1).padStart(2, '0');
    const d = String(nep.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return '2083-07-25';
  }
};

export const normalizeLoanProductKey = (product?: string): string =>
  String(product || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const normalizeDuplicateMemberId = (val?: string): string =>
  toEnglishDigits(String(val || ''))
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase()
    .replace(/^0+(?=\d)/, '');

export const normalizeCitizenshipKey = (val?: string): string => {
  const cleaned = toEnglishDigits(String(val || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!cleaned || cleaned.length < 4 || /^0+$/.test(cleaned) || cleaned === 'none' || cleaned === 'null') {
    return '';
  }
  return cleaned;
};

export const findDuplicateMember = (
  existingMembers: MFMember[],
  candidate: { memberId?: string; citizenshipNo?: string },
  excludeRecordId?: string
): MFMember | undefined => {
  const memKey = normalizeDuplicateMemberId(candidate.memberId);
  const citKey = normalizeCitizenshipKey(candidate.citizenshipNo);
  if (!memKey && !citKey) return undefined;
  return existingMembers.find(m => {
    if (excludeRecordId && m.id === excludeRecordId) return false;
    if (memKey && normalizeDuplicateMemberId(m.memberId) === memKey) return true;
    if (citKey && normalizeCitizenshipKey(m.citizenshipNo) === citKey) return true;
    return false;
  });
};

export const findUnclosedDuplicateLoan = (
  existingLoans: MFLoanRecord[],
  memberId: string,
  loanProduct: string
): MFLoanRecord | undefined => {
  const memKey = normalizeDuplicateMemberId(memberId);
  const prodKey = normalizeLoanProductKey(loanProduct);
  if (!memKey || !prodKey) return undefined;
  return existingLoans.find(l => {
    if (l.status === 'CLOSED') return false;
    const lMemKey = normalizeDuplicateMemberId(l.memberId);
    const lProdKey = normalizeLoanProductKey(l.loanProduct);
    return lMemKey === memKey && lProdKey === prodKey;
  });
};

export const DEFAULT_SAVING_PERIOD_YEARS = 6;

export const calculateBsMaturityDateByYears = (
  openBs?: string,
  periodYears: number = DEFAULT_SAVING_PERIOD_YEARS
): string => {
  const norm = normalizeBsDate(openBs);
  if (!norm) return '';
  const yearsNum = Number(periodYears);
  if (!Number.isFinite(yearsNum) || yearsNum <= 0) return norm;
  const parts = norm.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return norm;
  const [y0, m0, d0] = parts;
  const totalMonths = Math.max(1, Math.round(yearsNum * 12));
  let y = y0;
  let m = m0 + totalMonths;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m <= 0) {
    m += 12;
    y -= 1;
  }
  const mm = String(m).padStart(2, '0');
  const dd = String(d0).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
};

export const resolveSavingOpenDateBs = (
  s: Pick<MFSavingsRecord, 'dateBs' | 'date'>
): string => {
  const candidates = [s.dateBs, s.date];
  for (const raw of candidates) {
    const norm = normalizeBsDate(raw);
    if (!norm) continue;
    const match = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) continue;
    const year = parseInt(match[1], 10);
    if (year >= 2050 && year <= 2099) {
      return norm;
    }
    if (year >= 1990 && year <= 2049) {
      try {
        const month = parseInt(match[2], 10);
        const day = parseInt(match[3], 10);
        const nep = new NepaliDate(new Date(year, month - 1, day));
        const by = nep.getYear();
        const bm = String(nep.getMonth() + 1).padStart(2, '0');
        const bd = String(nep.getDate()).padStart(2, '0');
        return `${by}-${bm}-${bd}`;
      } catch {
        // continue
      }
    }
  }
  return '';
};

export const resolveSavingPeriodYears = (
  s?: Pick<MFSavingsRecord, 'periodYears'> | null
): number => {
  const n = Number(s?.periodYears);
  if (Number.isFinite(n) && n > 0) return n;
  return DEFAULT_SAVING_PERIOD_YEARS;
};

export const resolveSavingMaturityDateBs = (
  s?: Pick<MFSavingsRecord, 'maturityDateBs' | 'periodYears' | 'dateBs' | 'date'> | null
): string => {
  if (!s) return '';
  const explicit = normalizeBsDate(s.maturityDateBs);
  if (explicit && /^(?:20[5-9]\d|21\d\d)-\d{2}-\d{2}$/.test(explicit)) {
    return explicit;
  }
  const openBs = resolveSavingOpenDateBs(s);
  if (!openBs) return '';
  return calculateBsMaturityDateByYears(openBs, resolveSavingPeriodYears(s));
};

export const isSavingStatusClosed = (status?: string): boolean => {
  const raw = String(status || '').trim().toUpperCase();
  return raw === 'CLOSED' || raw === 'CLOSE' || raw === 'INACTIVE' || raw === 'DUE' || raw === 'PENDING';
};

export const isLoanStatusClosed = (status?: string): boolean => {
  const raw = String(status || '').trim().toUpperCase();
  return raw === 'CLOSED' || raw === 'CLOSE';
};

export const getEffectiveSavingStatus = (
  savingOrStatus?: MFSavingsRecord | string | null
): 'ACTIVE' | 'MATURED' | 'CLOSED' => {
  if (!savingOrStatus) return 'ACTIVE';
  if (typeof savingOrStatus === 'string') {
    const raw = savingOrStatus.toUpperCase();
    if (isSavingStatusClosed(raw)) return 'CLOSED';
    if (raw === 'MATURED') return 'MATURED';
    return 'ACTIVE';
  }
  const raw = String(savingOrStatus.status || '').toUpperCase();
  if (isSavingStatusClosed(raw)) return 'CLOSED';
  if (raw === 'MATURED') return 'MATURED';
  const maturityBs = resolveSavingMaturityDateBs(savingOrStatus);
  const isValidBs = /^(?:20[5-9]\d|21\d\d)-\d{2}-\d{2}$/.test(maturityBs);
  if (isValidBs && maturityBs <= getTodayBsDate()) {
    return 'MATURED';
  }
  return 'ACTIVE';
};

const MF_SAVING_META_REGEX = /\s*\[\[MF_META:([^\]]+)\]\]\s*$/;

const decodeSavingRemarksMeta = (
  rawRemarks?: string | null
): { cleanRemarks: string; periodYears?: number; maturityDateBs?: string } => {
  const str = String(rawRemarks || '');
  const match = str.match(MF_SAVING_META_REGEX);
  if (!match) return { cleanRemarks: str };
  const cleanRemarks = str.replace(MF_SAVING_META_REGEX, '').trim();
  const pairs = match[1].split(';');
  let periodYears: number | undefined;
  let maturityDateBs: string | undefined;
  for (const pair of pairs) {
    const [k, v] = pair.split('=');
    if (k === 'periodYears') {
      const parsed = parseFloat(v);
      if (Number.isFinite(parsed) && parsed > 0) periodYears = parsed;
    } else if (k === 'maturityDateBs' && v) {
      const norm = normalizeBsDate(v);
      if (norm) maturityDateBs = norm;
    }
  }
  return { cleanRemarks, periodYears, maturityDateBs };
};

const encodeSavingRemarksWithMeta = (
  remarks?: string,
  periodYears?: number,
  maturityDateBs?: string
): string => {
  const { cleanRemarks } = decodeSavingRemarksMeta(remarks);
  const parts: string[] = [];
  const yrs = Number(periodYears);
  if (Number.isFinite(yrs) && yrs > 0) parts.push(`periodYears=${yrs}`);
  const mat = normalizeBsDate(maturityDateBs);
  if (mat) parts.push(`maturityDateBs=${mat}`);
  if (parts.length === 0) return cleanRemarks;
  const tag = `[[MF_META:${parts.join(';')}]]`;
  return cleanRemarks ? `${cleanRemarks} ${tag}` : tag;
};

const notifySavingsUpdated = (): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('mf_savings_updated'));
  }
};

export const normalizeSavingProductKey = (savingTypeOrProduct?: string): string => {
  const raw = String(savingTypeOrProduct || '').trim();
  if (!raw) return '';
  const typeWrapperMatch = raw.match(/^(?:normal saving|recurring saving)\s*\(([^)]+)\)\s*$/i);
  const extracted = typeWrapperMatch ? typeWrapperMatch[1] : raw;
  return extracted
    .replace(/\s*\(\s*\d+(?:\.\d+)?%\s*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

export const findActiveDuplicateSaving = (
  existingSavings: MFSavingsRecord[],
  memberId: string,
  savingTypeOrProduct: string,
  excludeSavingId?: string
): MFSavingsRecord | undefined => {
  const memKey = normalizeDuplicateMemberId(memberId);
  const prodKey = normalizeSavingProductKey(savingTypeOrProduct);
  if (!memKey || !prodKey) return undefined;
  return existingSavings.find(s => {
    if (excludeSavingId && s.id === excludeSavingId) return false;
    if (isSavingStatusClosed(s.status)) return false;
    const sMemKey = normalizeDuplicateMemberId(s.memberId);
    const sProdKey = normalizeSavingProductKey(s.savingType);
    return sMemKey === memKey && sProdKey === prodKey;
  });
};

// Legacy demo/sample data removed — Micro-Finance relies strictly on real user/Supabase records.
const DEFAULT_CENTERS: MFCenter[] = [];
const DEFAULT_GROUPS: MFSamuhGroup[] = [];
const DEFAULT_MEMBERS: MFMember[] = [];
const DEFAULT_SAVINGS: MFSavingsRecord[] = [];
const DEFAULT_LOANS: MFLoanRecord[] = [];

const LEGACY_DEMO_CENTER_SIGNATURES: Array<{ id: string; code: string; name: string }> = [
  { id: 'cnt-1', code: 'C-001', name: 'Center 01 (Janaki Chowk)' },
  { id: 'cnt-2', code: 'C-002', name: 'Center 02 (Shree Ram Chowk)' },
  { id: 'cnt-3', code: 'C-003', name: 'Center 03 (Mahabir Chowk)' },
];

const LEGACY_DEMO_GROUP_SIGNATURES: Array<{ id: string; code: string; name: string }> = [
  { id: 'grp-1', code: 'G-001', name: 'Laxmi Mahila Samuh' },
  { id: 'grp-2', code: 'G-002', name: 'Saraswati Mahila Samuh' },
  { id: 'grp-3', code: 'G-003', name: 'Radha Krishna Mahila Samuh' },
];

const LEGACY_DEMO_MEMBER_SIGNATURES: Array<{ id: string; memberId: string; citizenshipNo: string }> = [
  { id: 'mem-1', memberId: 'M-1001', citizenshipNo: '18-01-75-01234' },
  { id: 'mem-2', memberId: 'M-1002', citizenshipNo: '18-02-76-08912' },
  { id: 'mem-3', memberId: 'M-1003', citizenshipNo: '18-01-72-04567' },
  { id: 'mem-4', memberId: 'M-1004', citizenshipNo: '18-01-79-11223' },
];

const LEGACY_DEMO_SAVING_SIGNATURES: Array<{ id: string; receiptNo: string; accountNo: string }> = [
  { id: 'sav-1', receiptNo: 'REC-501', accountNo: 'SAV-1001' },
  { id: 'sav-2', receiptNo: 'REC-502', accountNo: 'SAV-1002' },
  { id: 'sav-3', receiptNo: 'REC-503', accountNo: 'SAV-1003' },
];

const LEGACY_DEMO_LOAN_SIGNATURES: Array<{ id: string; accountNo: string; memberId: string }> = [
  { id: 'ln-1', accountNo: 'LN-2001', memberId: 'M-1001' },
  { id: 'ln-2', accountNo: 'LN-2002', memberId: 'M-1002' },
  { id: 'ln-3', accountNo: 'LN-2003', memberId: 'M-1003' },
];

const isLegacyDemoCenter = (c: Partial<MFCenter> | null | undefined): boolean =>
  Boolean(c && LEGACY_DEMO_CENTER_SIGNATURES.some(sig => c.id === sig.id && c.code === sig.code && c.name === sig.name));

const isLegacyDemoGroup = (g: Partial<MFSamuhGroup> | null | undefined): boolean =>
  Boolean(g && LEGACY_DEMO_GROUP_SIGNATURES.some(sig => g.id === sig.id && g.code === sig.code && g.name === sig.name));

const isLegacyDemoMember = (m: Partial<MFMember> | null | undefined): boolean =>
  Boolean(m && LEGACY_DEMO_MEMBER_SIGNATURES.some(sig => m.id === sig.id && m.memberId === sig.memberId && m.citizenshipNo === sig.citizenshipNo));

const isLegacyDemoSaving = (s: Partial<MFSavingsRecord> | null | undefined): boolean =>
  Boolean(s && LEGACY_DEMO_SAVING_SIGNATURES.some(sig => s.id === sig.id && s.accountNo === sig.accountNo && (!s.receiptNo || s.receiptNo === sig.receiptNo)));

const isLegacyDemoLoan = (l: Partial<MFLoanRecord> | null | undefined): boolean =>
  Boolean(l && LEGACY_DEMO_LOAN_SIGNATURES.some(sig => l.id === sig.id && l.accountNo === sig.accountNo && l.memberId === sig.memberId));

const bgPurgeDemoIds = async (table: string, ids: string[]): Promise<void> => {
  if (!supabase || ids.length === 0) return;
  try {
    await supabase.from(table).delete().in('id', ids);
  } catch (err) {
    console.warn(`Supabase legacy demo cleanup for ${table} failed:`, err);
  }
};

interface SupabaseLoanRow {
  id: string;
  member_id: string;
  account_no: string;
  name: string;
  center_name: string;
  group_name: string;
  loan_date: string;
  loan_date_bs: string;
  loan_amount: number;
  remaining_amount: number;
  installment_amount: number;
  total_installments: number;
  paid_installments: number;
  interest_rate: number;
  status: 'ACTIVE' | 'MATURED' | 'CLOSED';
  loan_product: string;
  maturity_date: string;
  closed_date?: string;
  closed_date_bs?: string;
  created_by?: string;
  created_by_name?: string;
  created_at?: string;
}

const mapLoanToRow = (loan: MFLoanRecord): SupabaseLoanRow => ({
  id: loan.id,
  member_id: loan.memberId,
  account_no: loan.accountNo,
  name: loan.name,
  center_name: loan.centerName || '',
  group_name: loan.groupName || '',
  loan_date: loan.loanDate || '',
  loan_date_bs: normalizeBsDate(loan.loanDateBs || loan.loanDate),
  loan_amount: Number(loan.loanAmount) || 0,
  remaining_amount: Number(loan.remainingAmount) || 0,
  installment_amount: Number(loan.installmentAmount) || 0,
  total_installments: Math.max(1, Math.round(Number(loan.totalInstallments) || 12)),
  paid_installments: Math.max(0, Math.round(Number(loan.paidInstallments) || 0)),
  interest_rate: Number(loan.interestRate) || 14,
  status: loan.status,
  loan_product: loan.loanProduct || '',
  maturity_date: loan.maturityDate || '',
  closed_date: loan.closedDate || '',
  closed_date_bs: normalizeBsDate(loan.closedDateBs || ''),
  created_by: loan.createdBy || '',
  created_by_name: loan.createdByName || '',
  created_at: loan.createdAt ? (loan.createdAt.includes('T') ? loan.createdAt : `${loan.createdAt}T00:00:00.000Z`) : new Date().toISOString()
});

const mapRowToLoan = (row: SupabaseLoanRow): MFLoanRecord => ({
  id: row.id,
  memberId: row.member_id,
  accountNo: row.account_no,
  name: row.name,
  centerName: row.center_name || '',
  groupName: row.group_name || '',
  loanDate: row.loan_date || '',
  loanDateBs: row.loan_date_bs || row.loan_date || '',
  loanAmount: Number(row.loan_amount) || 0,
  remainingAmount: Number(row.remaining_amount) || 0,
  installmentAmount: Number(row.installment_amount) || 0,
  totalInstallments: Number(row.total_installments) || 12,
  paidInstallments: Number(row.paid_installments) || 0,
  interestRate: Number(row.interest_rate) || 14,
  status: (row.status as 'ACTIVE' | 'MATURED' | 'CLOSED') || 'ACTIVE',
  loanProduct: row.loan_product || '',
  maturityDate: row.maturity_date || '',
  closedDate: row.closed_date || '',
  closedDateBs: row.closed_date_bs || '',
  createdBy: row.created_by || undefined,
  createdByName: row.created_by_name || undefined,
  createdAt: row.created_at ? String(row.created_at).split('T')[0] : new Date().toISOString().split('T')[0]
});

const mapCenterToRow = (c: MFCenter) => ({
  id: c.id,
  code: c.code,
  name: c.name,
  location: c.location || '',
  branch: c.branch || '',
  meeting_day: c.meetingDay || '',
  status: c.status || 'ACTIVE',
  field_officer: c.fieldOfficer || '',
  contact_no: c.contactNo || '',
  created_at: c.createdAt || new Date().toISOString().split('T')[0],
  updated_at: new Date().toISOString()
});

const mapRowToCenter = (r: Record<string, unknown>): MFCenter => ({
  id: String(r.id),
  code: String(r.code || ''),
  name: String(r.name || ''),
  location: String(r.location || ''),
  branch: String(r.branch || ''),
  meetingDay: String(r.meeting_day || ''),
  status: r.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  fieldOfficer: r.field_officer ? String(r.field_officer) : undefined,
  contactNo: r.contact_no ? String(r.contact_no) : undefined,
  createdAt: String(r.created_at || '')
});

const mapGroupToRow = (g: MFSamuhGroup) => ({
  id: g.id,
  code: g.code,
  name: g.name,
  center_id: g.centerId,
  center_name: g.centerName || '',
  place: g.place || '',
  members_count: Math.max(0, Math.round(Number(g.membersCount) || 0)),
  meeting_day: g.meetingDay || '',
  status: g.status || 'ACTIVE',
  leader_name: g.leaderName || '',
  leader_mobile: g.leaderMobile || '',
  created_at: g.createdAt || new Date().toISOString().split('T')[0],
  updated_at: new Date().toISOString()
});

const mapRowToGroup = (r: Record<string, unknown>): MFSamuhGroup => ({
  id: String(r.id),
  code: String(r.code || ''),
  name: String(r.name || ''),
  centerId: String(r.center_id || ''),
  centerName: String(r.center_name || ''),
  place: String(r.place || ''),
  membersCount: Number(r.members_count) || 0,
  meetingDay: String(r.meeting_day || ''),
  status: r.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  leaderName: r.leader_name ? String(r.leader_name) : undefined,
  leaderMobile: r.leader_mobile ? String(r.leader_mobile) : undefined,
  createdAt: String(r.created_at || '')
});

const mapMemberToRow = (m: MFMember) => ({
  id: m.id,
  member_id: m.memberId,
  name: m.name,
  citizenship_no: m.citizenshipNo || '',
  mobile: m.mobile || '',
  gender: m.gender || 'Female',
  branch: m.branch || '',
  center_id: m.centerId || '',
  center_name: m.centerName || '',
  samuh_id: m.samuhId || '',
  samuh_name: m.samuhName || '',
  role: m.role || 'Member',
  savings_account_no: m.savingsAccountNo || '',
  address: m.address || '',
  joined_date: m.joinedDate || '',
  status: m.status || 'ACTIVE',
  total_savings: Number(m.totalSavings) || 0,
  active_loan_amount: Number(m.activeLoanAmount) || 0,
  photo_url: m.photoUrl || null,
  created_at: m.createdAt || new Date().toISOString().split('T')[0],
  updated_at: new Date().toISOString()
});

const mapRowToMember = (r: Record<string, unknown>): MFMember => ({
  id: String(r.id),
  memberId: String(r.member_id || ''),
  name: String(r.name || ''),
  citizenshipNo: String(r.citizenship_no || ''),
  mobile: String(r.mobile || ''),
  gender: (r.gender === 'Male' || r.gender === 'Other' ? r.gender : 'Female'),
  branch: String(r.branch || ''),
  centerId: String(r.center_id || ''),
  centerName: String(r.center_name || ''),
  samuhId: String(r.samuh_id || ''),
  samuhName: String(r.samuh_name || ''),
  role: (['Leader', 'Secretary', 'Treasurer', 'Member'].includes(String(r.role)) ? String(r.role) : 'Member') as MFMember['role'],
  savingsAccountNo: String(r.savings_account_no || ''),
  address: String(r.address || ''),
  joinedDate: String(r.joined_date || ''),
  status: r.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  totalSavings: Number(r.total_savings) || 0,
  activeLoanAmount: Number(r.active_loan_amount) || 0,
  photoUrl: r.photo_url ? String(r.photo_url) : undefined,
  createdAt: String(r.created_at || '')
});

const mapSavingToRow = (s: MFSavingsRecord) => {
  const periodYears = resolveSavingPeriodYears(s);
  const maturityDateBs = resolveSavingMaturityDateBs({ ...s, periodYears });
  return {
    id: s.id,
    member_id: s.memberId,
    account_no: s.accountNo,
    name: s.name,
    group_name: s.groupName || '',
    center_name: s.centerName || '',
    date: s.date || '',
    date_bs: s.dateBs || '',
    amount: Number(s.amount) || 0,
    saving_type: s.savingType || 'Compulsory',
    status: s.status || 'ACTIVE',
    collected_by: s.collectedBy || '',
    created_by: s.createdBy || null,
    created_by_name: s.createdByName || null,
    receipt_no: s.receiptNo || '',
    remarks: encodeSavingRemarksWithMeta(s.remarks, periodYears, maturityDateBs),
    created_at: s.createdAt || new Date().toISOString().split('T')[0],
    updated_at: new Date().toISOString()
  };
};

const mapRowToSaving = (r: Record<string, unknown>): MFSavingsRecord => {
  const rawRemarks = r.remarks ? String(r.remarks) : '';
  const decoded = decodeSavingRemarksMeta(rawRemarks);
  const dateStr = String(r.date || '');
  const dateBsStr = r.date_bs ? String(r.date_bs) : undefined;
  const dbPeriod = Number(r.period_years);
  const periodYears =
    Number.isFinite(dbPeriod) && dbPeriod > 0
      ? dbPeriod
      : decoded.periodYears ?? DEFAULT_SAVING_PERIOD_YEARS;
  const dbMaturity = r.maturity_date_bs ? normalizeBsDate(String(r.maturity_date_bs)) : '';
  const maturityDateBs =
    dbMaturity ||
    decoded.maturityDateBs ||
    resolveSavingMaturityDateBs({ date: dateStr, dateBs: dateBsStr, periodYears });

  return {
    id: String(r.id),
    memberId: String(r.member_id || ''),
    accountNo: String(r.account_no || ''),
    name: String(r.name || ''),
    groupName: String(r.group_name || ''),
    centerName: String(r.center_name || ''),
    date: dateStr,
    dateBs: dateBsStr,
    amount: Number(r.amount) || 0,
    savingType: String(r.saving_type || 'Compulsory'),
    status: ((): MFSavingsRecord['status'] => {
      const raw = String(r.status || '').toUpperCase();
      if (raw === 'CLOSED' || raw === 'INACTIVE' || raw === 'DUE' || raw === 'PENDING') return 'CLOSED';
      if (raw === 'MATURED') return 'MATURED';
      return 'ACTIVE';
    })(),
    periodYears,
    maturityDateBs,
    collectedBy: r.collected_by ? String(r.collected_by) : undefined,
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdByName: r.created_by_name ? String(r.created_by_name) : undefined,
    receiptNo: r.receipt_no ? String(r.receipt_no) : undefined,
    remarks: decoded.cleanRemarks || undefined,
    createdAt: String(r.created_at || '')
  };
};

const mapSheetToRow = (s: MFCollectionSheet) => ({
  id: s.id,
  center_id: s.centerId,
  center_name: s.centerName || '',
  group_id: s.groupId,
  group_name: s.groupName || '',
  year: s.year || '',
  month: s.month || '',
  day: s.day || '',
  date_display: s.dateDisplay || '',
  status: s.status || 'GENERATED',
  total_compulsory_saving: Number(s.totalCompulsorySaving) || 0,
  total_optional_saving: Number(s.totalOptionalSaving) || 0,
  total_loan_principal: Number(s.totalLoanPrincipal) || 0,
  total_loan_interest: Number(s.totalLoanInterest) || 0,
  total_expected: Number(s.totalExpected) || 0,
  total_collected: Number(s.totalCollected) || 0,
  member_count: Math.max(0, Math.round(Number(s.memberCount) || 0)),
  collected_by: s.collectedBy || '',
  created_at: s.createdAt || new Date().toISOString().split('T')[0],
  updated_at: new Date().toISOString()
});

const parseSigMembers = (val: unknown): MFSignatureSheetMember[] => {
  if (Array.isArray(val)) return val as MFSignatureSheetMember[];
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as MFSignatureSheetMember[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

const mapRowToSheet = (r: Record<string, unknown>): MFCollectionSheet => {
  const year = String(r.year || '');
  const month = String(r.month || '');
  const day = String(r.day || '');
  const rawDisplay = String(r.date_display || '').trim();
  const dateDisplay = rawDisplay || [year, month, day].filter(Boolean).join(' ');
  const rawStatus = String(r.status || 'GENERATED').toUpperCase();
  const status = (['GENERATED', 'COLLECTED', 'PENDING'].includes(rawStatus) ? rawStatus : 'GENERATED') as MFCollectionSheet['status'];
  return {
    id: String(r.id),
    centerId: String(r.center_id || ''),
    centerName: String(r.center_name || ''),
    groupId: String(r.group_id || ''),
    groupName: String(r.group_name || ''),
    year,
    month,
    day,
    dateDisplay,
    status,
    totalCompulsorySaving: Number(r.total_compulsory_saving) || 0,
    totalOptionalSaving: Number(r.total_optional_saving) || 0,
    totalLoanPrincipal: Number(r.total_loan_principal) || 0,
    totalLoanInterest: Number(r.total_loan_interest) || 0,
    totalExpected: Number(r.total_expected) || 0,
    totalCollected: Number(r.total_collected) || 0,
    memberCount: Number(r.member_count) || 0,
    collectedBy: r.collected_by ? String(r.collected_by) : undefined,
    createdAt: String(r.created_at || '')
  };
};

const mapSigSheetToRow = (s: MFSignatureSheet) => ({
  id: s.id,
  sheet_no: s.sheetNo,
  center_id: s.centerId,
  center_name: s.centerName || '',
  group_id: s.groupId,
  group_name: s.groupName || '',
  date_bs: s.dateBs || '',
  location: s.location || '',
  branch_name: s.branchName || '',
  branch_address: s.branchAddress || '',
  members: Array.isArray(s.members) ? s.members : [],
  total_members: Math.max(0, Math.round(Number(s.totalMembers) || 0)),
  total_savings: Number(s.totalSavings) || 0,
  total_loans: Number(s.totalLoans) || 0,
  total_due: Number(s.totalDue) || 0,
  officer_name: s.officerName || '',
  created_at: s.createdAt || new Date().toISOString().split('T')[0],
  updated_at: new Date().toISOString()
});

const mapRowToSigSheet = (r: Record<string, unknown>): MFSignatureSheet => ({
  id: String(r.id),
  sheetNo: String(r.sheet_no || ''),
  centerId: String(r.center_id || ''),
  centerName: String(r.center_name || ''),
  groupId: String(r.group_id || ''),
  groupName: String(r.group_name || ''),
  dateBs: String(r.date_bs || ''),
  location: String(r.location || ''),
  branchName: String(r.branch_name || ''),
  branchAddress: String(r.branch_address || ''),
  members: parseSigMembers(r.members),
  totalMembers: Number(r.total_members) || 0,
  totalSavings: Number(r.total_savings) || 0,
  totalLoans: Number(r.total_loans) || 0,
  totalDue: r.total_due !== undefined && r.total_due !== null ? Number(r.total_due) : undefined,
  officerName: String(r.officer_name || ''),
  createdAt: String(r.created_at || '')
});

const parseDepositRows = (val: unknown): MFDepositSheetRow[] => {
  if (Array.isArray(val)) return val as MFDepositSheetRow[];
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as MFDepositSheetRow[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

const mapDepositSheetToRow = (d: MFDepositSheet) => ({
  id: d.id,
  sheet_no: d.sheetNo,
  year: d.year || '',
  month: d.month || '',
  day: d.day || '',
  date_bs: d.dateBs || '',
  date_display: d.dateDisplay || '',
  center_id: d.centerId,
  center_name: d.centerName || '',
  group_id: d.groupId,
  group_name: d.groupName || '',
  location: d.location || '',
  branch_name: d.branchName || '',
  employee_name: d.employeeName || '',
  rows: Array.isArray(d.rows) ? d.rows : [],
  total_saving: Number(d.totalSaving) || 0,
  total_loan: Number(d.totalLoan) || 0,
  grand_total: Number(d.grandTotal) || 0,
  created_at: d.createdAt || new Date().toISOString().split('T')[0],
  updated_at: d.updatedAt || new Date().toISOString()
});

const mapRowToDepositSheet = (r: Record<string, unknown>): MFDepositSheet => ({
  id: String(r.id),
  sheetNo: String(r.sheet_no || ''),
  year: String(r.year || ''),
  month: String(r.month || ''),
  day: String(r.day || ''),
  dateBs: String(r.date_bs || ''),
  dateDisplay: String(r.date_display || ''),
  centerId: String(r.center_id || ''),
  centerName: String(r.center_name || ''),
  groupId: String(r.group_id || ''),
  groupName: String(r.group_name || ''),
  location: String(r.location || ''),
  branchName: String(r.branch_name || ''),
  employeeName: String(r.employee_name || ''),
  rows: parseDepositRows(r.rows),
  totalSaving: Number(r.total_saving) || 0,
  totalLoan: Number(r.total_loan) || 0,
  grandTotal: Number(r.grand_total) || 0,
  createdAt: String(r.created_at || ''),
  updatedAt: r.updated_at ? String(r.updated_at) : undefined
});

const safeSetLocalStorage = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`localStorage write skipped for ${key}:`, err);
  }
};

// Egress-saving in-memory sync cache & in-flight deduplication for Micro-Finance Supabase fetches
const MF_FETCH_TTL_MS = 5 * 60 * 1000; // 5 minutes for savings/loans
const MF_ALL_FETCH_TTL_MS = 3 * 60 * 1000; // 3 minutes for full MF hydration
const mfSyncMeta: {
  savingsFetchedAt: number;
  loansFetchedAt: number;
  allFetchedAt: number;
  inFlightSavings: Promise<MFSavingsRecord[]> | null;
  inFlightLoans: Promise<MFLoanRecord[]> | null;
  inFlightAll: Promise<{
    centers: MFCenter[];
    groups: MFSamuhGroup[];
    members: MFMember[];
    savings: MFSavingsRecord[];
    loans: MFLoanRecord[];
    sheets: MFCollectionSheet[];
    signatureSheets: MFSignatureSheet[];
    settings: MFSettings;
  }> | null;
} = {
  savingsFetchedAt: 0,
  loansFetchedAt: 0,
  allFetchedAt: 0,
  inFlightSavings: null,
  inFlightLoans: null,
  inFlightAll: null
};

const invalidateMfSyncCache = (table?: string): void => {
  if (!table || table === 'mf_savings') mfSyncMeta.savingsFetchedAt = 0;
  if (!table || table === 'mf_loans') mfSyncMeta.loansFetchedAt = 0;
  mfSyncMeta.allFetchedAt = 0;
};

const bgUpsert = async (table: string, rows: Record<string, unknown>[]): Promise<void> => {
  invalidateMfSyncCache(table);
  if (!supabase || rows.length === 0) return;
  const CHUNK_SIZE = 500;
  try {
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.from(table).upsert(chunk, { onConflict: 'id' });
      if (error) console.warn(`Supabase ${table} upsert warning:`, error.message);
    }
  } catch (err) {
    console.warn(`Supabase ${table} upsert failed:`, err);
  }
};

const fetchAllRowsPaginated = async (
  table: string,
  options?: {
    orderColumn?: string;
    filter?: { column: string; op: 'eq' | 'neq'; value: string };
  }
): Promise<{ data: Record<string, unknown>[] | null; error: { message: string } | null }> => {
  if (!supabase) return { data: null, error: null };
  const PAGE_SIZE = 1000;
  const orderCol = options?.orderColumn || 'created_at';

  const runPaged = async (useOrderCol: boolean): Promise<{ data: Record<string, unknown>[] | null; error: { message: string } | null }> => {
    const allRows: Record<string, unknown>[] = [];
    const seenIds = new Set<string>();
    let from = 0;

    while (from < 50000) {
      let query = supabase.from(table).select('*');
      if (options?.filter) {
        if (options.filter.op === 'eq') {
          query = query.eq(options.filter.column, options.filter.value);
        } else {
          query = query.neq(options.filter.column, options.filter.value);
        }
      }
      if (useOrderCol) {
        query = query.order(orderCol, { ascending: false }).order('id', { ascending: false });
      } else {
        query = query.order('id', { ascending: false });
      }

      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) return { data: null, error };
      const page = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      page.forEach(row => {
        const rowId = row?.id !== undefined && row?.id !== null ? String(row.id) : '';
        if (rowId) {
          if (!seenIds.has(rowId)) {
            seenIds.add(rowId);
            allRows.push(row);
          }
        } else {
          allRows.push(row);
        }
      });

      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    return { data: allRows, error: null };
  };

  const primary = await runPaged(true);
  if (!primary.error) return primary;
  console.warn(`Supabase ${table} ordered paginated select failed, retrying by id:`, primary.error.message);
  return await runPaged(false);
};

const bgDelete = async (table: string, id: string): Promise<void> => {
  invalidateMfSyncCache(table);
  if (!supabase || !id) return;
  try {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) console.warn(`Supabase ${table} delete warning:`, error.message);
  } catch (err) {
    console.warn(`Supabase ${table} delete failed:`, err);
  }
};

const getClosedLoansLocalRaw = (): MFLoanRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLOSED_LOANS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((l: MFLoanRecord) => !isLegacyDemoLoan(l));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(STORAGE_KEYS.CLOSED_LOANS, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    }
  } catch (e) {
    console.error(e);
  }
  return DEFAULT_LOANS.filter(l => l.status === 'CLOSED');
};

const saveClosedLoansLocalRaw = (closedLoans: MFLoanRecord[]): void => {
  localStorage.setItem(STORAGE_KEYS.CLOSED_LOANS, JSON.stringify(closedLoans));
};

const mergeClosedLoanArchive = (loan: MFLoanRecord): MFLoanRecord[] => {
  const existing = getClosedLoansLocalRaw();
  const filtered = existing.filter(l => l.id !== loan.id);
  const next = [loan, ...filtered];
  saveClosedLoansLocalRaw(next);
  return next;
};

// Legacy default sheet IDs removed — reports rely strictly on real user/Supabase data.
const LEGACY_DEFAULT_SHEET_IDS = new Set(['cs-1', 'cs-2', 'cs-3']);
const LEGACY_DEFAULT_SIG_SHEET_IDS = new Set(['sig-1', 'sig-2']);

const DEFAULT_SETTINGS: MFSettings = {
  interestRateDefault: 14,
  compulsorySavingDefault: 500,
  meetingFrequency: 'Monthly',
  penaltyPerDayLate: 25,
  loanSchemes: [
    { id: 'sch-1', name: 'General Group Loan', rate: 14, maxLimit: 150000, maxMonths: 24 },
    { id: 'sch-2', name: 'Agriculture Micro Loan', rate: 12, maxLimit: 200000, maxMonths: 24 },
    { id: 'sch-3', name: 'Livestock Enterprise Loan', rate: 13, maxLimit: 120000, maxMonths: 18 },
    { id: 'sch-4', name: 'Emergency Family Loan', rate: 10, maxLimit: 50000, maxMonths: 12 }
  ],
  fieldOfficers: []
};

export const microFinanceService = {
  // Centers (never auto-seeds demo rows)
  getCenters: (): MFCenter[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CENTERS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((c: MFCenter) => !isLegacyDemoCenter(c));
          if (cleaned.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEYS.CENTERS, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_CENTERS;
  },

  saveCenters: (centers: MFCenter[]): void => {
    localStorage.setItem(STORAGE_KEYS.CENTERS, JSON.stringify(centers));
    void bgUpsert('mf_centers', centers.map(mapCenterToRow));
  },

  addCenter: (center: Omit<MFCenter, 'id' | 'createdAt'>): MFCenter => {
    assertDayNotEnded(center.branch);
    const centers = microFinanceService.getCenters();
    const newCenter: MFCenter = {
      ...center,
      id: 'cnt-' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newCenter, ...centers];
    localStorage.setItem(STORAGE_KEYS.CENTERS, JSON.stringify(updated));
    void bgUpsert('mf_centers', [mapCenterToRow(newCenter)]);
    return newCenter;
  },

  updateCenter: (id: string, updates: Partial<MFCenter>): MFCenter[] => {
    assertDayNotEnded(updates.branch);
    let updatedItem: MFCenter | null = null;
    const centers = microFinanceService.getCenters().map(c => {
      if (c.id === id) {
        updatedItem = { ...c, ...updates };
        return updatedItem;
      }
      return c;
    });
    localStorage.setItem(STORAGE_KEYS.CENTERS, JSON.stringify(centers));
    if (updatedItem) void bgUpsert('mf_centers', [mapCenterToRow(updatedItem)]);
    return centers;
  },

  deleteCenter: (id: string): MFCenter[] => {
    assertDayNotEnded();
    const centers = microFinanceService.getCenters().filter(c => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.CENTERS, JSON.stringify(centers));
    void bgDelete('mf_centers', id);
    return centers;
  },

  // Groups (never auto-seeds demo rows)
  getGroups: (): MFSamuhGroup[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.GROUPS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((g: MFSamuhGroup) => !isLegacyDemoGroup(g));
          if (cleaned.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_GROUPS;
  },

  saveGroups: (groups: MFSamuhGroup[]): void => {
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    void bgUpsert('mf_groups', groups.map(mapGroupToRow));
  },

  addGroup: (group: Omit<MFSamuhGroup, 'id' | 'createdAt'>): MFSamuhGroup => {
    assertDayNotEnded();
    const groups = microFinanceService.getGroups();
    const newGroup: MFSamuhGroup = {
      ...group,
      id: 'grp-' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newGroup, ...groups];
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(updated));
    void bgUpsert('mf_groups', [mapGroupToRow(newGroup)]);
    return newGroup;
  },

  updateGroup: (id: string, updates: Partial<MFSamuhGroup>): MFSamuhGroup[] => {
    assertDayNotEnded();
    let updatedItem: MFSamuhGroup | null = null;
    const groups = microFinanceService.getGroups().map(g => {
      if (g.id === id) {
        updatedItem = { ...g, ...updates };
        return updatedItem;
      }
      return g;
    });
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    if (updatedItem) void bgUpsert('mf_groups', [mapGroupToRow(updatedItem)]);
    return groups;
  },

  deleteGroup: (id: string): MFSamuhGroup[] => {
    assertDayNotEnded();
    const groups = microFinanceService.getGroups().filter(g => g.id !== id);
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    void bgDelete('mf_groups', id);
    return groups;
  },

  // Members (never auto-seeds demo rows)
  getMembers: (): MFMember[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.MEMBERS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((m: MFMember) => !isLegacyDemoMember(m));
          if (cleaned.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_MEMBERS;
  },

  saveMembers: (members: MFMember[]): void => {
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    void bgUpsert('mf_members', members.map(mapMemberToRow));
  },

  addMember: (member: Omit<MFMember, 'id' | 'createdAt'>): MFMember => {
    assertDayNotEnded(member.branch);
    const members = microFinanceService.getMembers();
    if (findDuplicateMember(members, { memberId: member.memberId, citizenshipNo: member.citizenshipNo })) {
      throw new Error('This member is already registered in the system.');
    }
    const newMember: MFMember = {
      ...member,
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newMember, ...members];
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updated));
    void bgUpsert('mf_members', [mapMemberToRow(newMember)]);
    // Also update member count in group
    if (newMember.samuhId) {
      const groups = microFinanceService.getGroups();
      let changedGroup: MFSamuhGroup | null = null;
      const updatedGroups = groups.map(g => {
        if (g.id === newMember.samuhId) {
          changedGroup = { ...g, membersCount: g.membersCount + 1 };
          return changedGroup;
        }
        return g;
      });
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(updatedGroups));
      if (changedGroup) void bgUpsert('mf_groups', [mapGroupToRow(changedGroup)]);
    }
    return newMember;
  },

  updateMember: (id: string, updates: Partial<MFMember>): MFMember[] => {
    assertDayNotEnded(updates.branch);
    const existing = microFinanceService.getMembers();
    const target = existing.find(m => m.id === id);
    if (target) {
      const nextMemberId = updates.memberId !== undefined ? updates.memberId : target.memberId;
      const nextCitizenshipNo = updates.citizenshipNo !== undefined ? updates.citizenshipNo : target.citizenshipNo;
      if (findDuplicateMember(existing, { memberId: nextMemberId, citizenshipNo: nextCitizenshipNo }, id)) {
        throw new Error('This member is already registered in the system.');
      }
    }
    let updatedItem: MFMember | null = null;
    const members = existing.map(m => {
      if (m.id === id) {
        updatedItem = { ...m, ...updates };
        return updatedItem;
      }
      return m;
    });
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    if (updatedItem) void bgUpsert('mf_members', [mapMemberToRow(updatedItem)]);
    return members;
  },

  deleteMember: (id: string): MFMember[] => {
    assertDayNotEnded();
    const members = microFinanceService.getMembers();
    const target = members.find(m => m.id === id);
    const updated = members.filter(m => m.id !== id);
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updated));
    void bgDelete('mf_members', id);
    if (target?.samuhId) {
      const groups = microFinanceService.getGroups();
      let changedGroup: MFSamuhGroup | null = null;
      const updatedGroups = groups.map(g => {
        if (g.id === target.samuhId) {
          changedGroup = { ...g, membersCount: Math.max(0, g.membersCount - 1) };
          return changedGroup;
        }
        return g;
      });
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(updatedGroups));
      if (changedGroup) void bgUpsert('mf_groups', [mapGroupToRow(changedGroup)]);
    }
    return updated;
  },

  // Savings (never auto-seeds demo rows)
  getSavings: (): MFSavingsRecord[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SAVINGS);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((s: MFSavingsRecord) => !isLegacyDemoSaving(s));
          if (filtered.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEYS.SAVINGS, JSON.stringify(filtered));
          }
          return filtered.map((s: MFSavingsRecord) => {
            const rawStatus = String(s.status || '').toUpperCase();
            return {
              ...s,
              status: (rawStatus === 'CLOSED' || rawStatus === 'INACTIVE' || rawStatus === 'DUE' || rawStatus === 'PENDING') ? 'CLOSED' : 'ACTIVE',
              dateBs: s.dateBs || (s.date && /^20[5-9]\d-/.test(normalizeBsDate(s.date)) ? normalizeBsDate(s.date) : '')
            };
          });
        }
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_SAVINGS;
  },

  saveSavings: (savings: MFSavingsRecord[]): void => {
    localStorage.setItem(STORAGE_KEYS.SAVINGS, JSON.stringify(savings));
    void bgUpsert('mf_savings', savings.map(mapSavingToRow));
    notifySavingsUpdated();
  },

  fetchSavingsFromSupabase: async (options?: { force?: boolean }): Promise<MFSavingsRecord[]> => {
    const localSavings = microFinanceService.getSavings();
    if (!options?.force) {
      if (mfSyncMeta.inFlightSavings) return mfSyncMeta.inFlightSavings;
      if (mfSyncMeta.savingsFetchedAt > 0 && Date.now() - mfSyncMeta.savingsFetchedAt < MF_FETCH_TTL_MS) {
        return localSavings;
      }
    }
    const run = (async (): Promise<MFSavingsRecord[]> => {
      try {
        const { data, error } = await fetchAllRowsPaginated('mf_savings');
        if (!error && Array.isArray(data)) {
          const mapped = data.map(mapRowToSaving);
          const demoIds = mapped.filter(isLegacyDemoSaving).map(s => s.id);
          const cleaned = mapped.filter(s => !isLegacyDemoSaving(s));
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_savings', demoIds);
          safeSetLocalStorage(STORAGE_KEYS.SAVINGS, cleaned);
          mfSyncMeta.savingsFetchedAt = Date.now();
          return cleaned;
        }
      } catch (e) {
        console.warn('Failed to fetch savings from Supabase, using local cache:', e);
      }
      return localSavings;
    })().finally(() => {
      mfSyncMeta.inFlightSavings = null;
    });
    mfSyncMeta.inFlightSavings = run;
    return run;
  },

  addSaving: (saving: Omit<MFSavingsRecord, 'id' | 'createdAt'>): MFSavingsRecord => {
    assertDayNotEnded();
    const savings = microFinanceService.getSavings();
    if (!isSavingStatusClosed(saving.status)) {
      const conflict = findActiveDuplicateSaving(savings, saving.memberId, saving.savingType);
      if (conflict) {
        throw new Error(
          `Cannot open saving account: Member (${saving.name} • ${saving.memberId}) already has an ACTIVE account (${conflict.accountNo}) under "${conflict.savingType}". Please close the existing account first before opening a new one in the same product.`
        );
      }
    }
    const periodYears = resolveSavingPeriodYears(saving);
    const maturityDateBs = resolveSavingMaturityDateBs({ ...saving, periodYears });
    const newSaving: MFSavingsRecord = {
      ...saving,
      periodYears,
      maturityDateBs,
      id: `sav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newSaving, ...savings];
    localStorage.setItem(STORAGE_KEYS.SAVINGS, JSON.stringify(updated));
    void bgUpsert('mf_savings', [mapSavingToRow(newSaving)]);
    notifySavingsUpdated();
    // Also update member's total savings
    const members = microFinanceService.getMembers();
    let changedMember: MFMember | null = null;
    const updatedMembers = members.map(m => {
      if (m.memberId === newSaving.memberId) {
        changedMember = { ...m, totalSavings: m.totalSavings + newSaving.amount };
        return changedMember;
      }
      return m;
    });
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updatedMembers));
    if (changedMember) void bgUpsert('mf_members', [mapMemberToRow(changedMember)]);
    return newSaving;
  },

  updateSaving: (id: string, updates: Partial<MFSavingsRecord>): MFSavingsRecord[] => {
    assertDayNotEnded();
    const existingList = microFinanceService.getSavings();
    const oldItem = existingList.find(s => s.id === id) || null;
    let updatedItem: MFSavingsRecord | null = null;

    const savings = existingList.map(s => {
      if (s.id === id) {
        const nextStatusRaw = String(updates.status ?? s.status ?? 'ACTIVE').toUpperCase();
        const normalizedStatus: 'ACTIVE' | 'MATURED' | 'CLOSED' =
          nextStatusRaw === 'CLOSED' || nextStatusRaw === 'INACTIVE' || nextStatusRaw === 'DUE' || nextStatusRaw === 'PENDING'
            ? 'CLOSED'
            : nextStatusRaw === 'MATURED'
            ? 'MATURED'
            : 'ACTIVE';
        const nextDateBs = normalizeBsDate(updates.dateBs ?? s.dateBs ?? s.date);
        const nextPeriodYears = resolveSavingPeriodYears({
          periodYears: updates.periodYears ?? s.periodYears
        });
        const nextMaturityDateBs =
          updates.maturityDateBs !== undefined
            ? normalizeBsDate(updates.maturityDateBs) || calculateBsMaturityDateByYears(nextDateBs, nextPeriodYears)
            : resolveSavingMaturityDateBs({
                ...s,
                ...updates,
                dateBs: nextDateBs,
                periodYears: nextPeriodYears
              });
        updatedItem = {
          ...s,
          ...updates,
          status: normalizedStatus,
          dateBs: nextDateBs,
          periodYears: nextPeriodYears,
          maturityDateBs: nextMaturityDateBs,
          amount: updates.amount !== undefined ? Number(updates.amount) || 0 : s.amount
        };
        return updatedItem;
      }
      return s;
    });

    localStorage.setItem(STORAGE_KEYS.SAVINGS, JSON.stringify(savings));
    if (updatedItem) {
      void bgUpsert('mf_savings', [mapSavingToRow(updatedItem)]);
      notifySavingsUpdated();

      // Adjust member totalSavings if amount, status, or memberId changed
      if (oldItem) {
        const oldRaw = String(oldItem.status || '').toUpperCase();
        const wasActive = oldRaw !== 'CLOSED' && oldRaw !== 'INACTIVE' && oldRaw !== 'DUE' && oldRaw !== 'PENDING';
        const isNowActive = updatedItem.status !== 'CLOSED';
        const oldDelta = wasActive ? Number(oldItem.amount) || 0 : 0;
        const newDelta = isNowActive ? Number(updatedItem.amount) || 0 : 0;

        if (oldItem.memberId !== updatedItem.memberId || oldDelta !== newDelta) {
          const changedMembers: MFMember[] = [];
          const members = microFinanceService.getMembers().map(m => {
            let nextTotal = Number(m.totalSavings) || 0;
            let changed = false;
            if (m.memberId === oldItem.memberId && oldDelta !== 0) {
              nextTotal = Math.max(0, nextTotal - oldDelta);
              changed = true;
            }
            if (m.memberId === updatedItem!.memberId && newDelta !== 0) {
              nextTotal += newDelta;
              changed = true;
            }
            if (changed) {
              const updatedMember = { ...m, totalSavings: nextTotal };
              changedMembers.push(updatedMember);
              return updatedMember;
            }
            return m;
          });
          if (changedMembers.length > 0) {
            localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
            void bgUpsert('mf_members', changedMembers.map(mapMemberToRow));
          }
        }
      }
    }
    return savings;
  },

  deleteSaving: (id: string): MFSavingsRecord[] => {
    assertDayNotEnded();
    const savings = microFinanceService.getSavings().filter(s => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.SAVINGS, JSON.stringify(savings));
    void bgDelete('mf_savings', id);
    notifySavingsUpdated();
    return savings;
  },

  // Loans (Active & Matured in main state; CLOSED archived in Supabase + CLOSED_LOANS; never auto-seeds demo rows)
  getLoans: (): MFLoanRecord[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.LOANS);
      if (data) {
        const parsed: MFLoanRecord[] = JSON.parse(data);
        if (Array.isArray(parsed)) {
          const withoutDemo = parsed.filter(l => !isLegacyDemoLoan(l));
          if (withoutDemo.length !== parsed.length) {
            localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(withoutDemo));
          }
          // Separate any CLOSED loans so main active table never carries closed rows
          const closedInMain = withoutDemo.filter(l => isLoanStatusClosed(l.status));
          if (closedInMain.length > 0) {
            closedInMain.forEach(cl => {
              mergeClosedLoanArchive({
                ...cl,
                status: 'CLOSED',
                closedDate: cl.closedDate || cl.maturityDate || new Date().toISOString().split('T')[0],
                closedDateBs: normalizeBsDate(cl.closedDateBs || cl.maturityDate || getTodayBsDate())
              });
            });
            const activeOnly = withoutDemo.filter(l => !isLoanStatusClosed(l.status));
            localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(activeOnly));
            return activeOnly;
          }
          return withoutDemo;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_LOANS.filter(l => !isLoanStatusClosed(l.status));
  },

  saveLoans: (loans: MFLoanRecord[]): void => {
    const activeOnly = loans.filter(l => !isLoanStatusClosed(l.status));
    localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(activeOnly));
  },

  upsertLoanToSupabase: async (loan: MFLoanRecord): Promise<void> => {
    try {
      const row = mapLoanToRow(loan);
      const { error } = await supabase.from('mf_loans').upsert(row, { onConflict: 'id' });
      if (error) {
        console.warn('Supabase mf_loans upsert warning:', error.message);
      }
    } catch (e) {
      console.warn('Supabase loan upsert skipped (offline/local fallback active):', e);
    }
  },

  deleteLoanFromSupabase: async (id: string): Promise<void> => {
    try {
      const { error } = await supabase.from('mf_loans').delete().eq('id', id);
      if (error) {
        console.warn('Supabase mf_loans delete warning:', error.message);
      }
    } catch (e) {
      console.warn('Supabase loan delete skipped:', e);
    }
  },

  migrateLegacyLoans: async (loans: MFLoanRecord[]): Promise<number> => {
    const validLoans = loans.filter(l => l && l.id && !isLegacyDemoLoan(l));
    if (validLoans.length === 0) return 0;
    const rows = validLoans.map(mapLoanToRow);
    for (let i = 0; i < rows.length; i += 50) {
      const chunk = rows.slice(i, i + 50);
      const { error } = await supabase.from('mf_loans').upsert(chunk, { onConflict: 'id' });
      if (error) throw new Error(error.message);
    }
    return rows.length;
  },

  // Fetch ONLY ACTIVE & MATURED loans from Supabase (excludes CLOSED to keep data load light)
  fetchActiveLoansFromSupabase: async (options?: { force?: boolean }): Promise<MFLoanRecord[]> => {
    const localActive = microFinanceService.getLoans();
    if (!options?.force) {
      if (mfSyncMeta.inFlightLoans) return mfSyncMeta.inFlightLoans;
      if (mfSyncMeta.loansFetchedAt > 0 && Date.now() - mfSyncMeta.loansFetchedAt < MF_FETCH_TTL_MS) {
        return localActive;
      }
    }
    const run = (async (): Promise<MFLoanRecord[]> => {
      try {
        const { data, error } = await fetchAllRowsPaginated('mf_loans', {
          orderColumn: 'created_at',
          filter: { column: 'status', op: 'neq', value: 'CLOSED' }
        });

        if (!error && Array.isArray(data)) {
          const mappedAll = data.map(r => mapRowToLoan(r as unknown as SupabaseLoanRow));
          const demoIds = mappedAll.filter(isLegacyDemoLoan).map(l => l.id);
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_loans', demoIds);
          const mapped = mappedAll.filter(l => !isLegacyDemoLoan(l) && !isLoanStatusClosed(l.status));
          safeSetLocalStorage(STORAGE_KEYS.LOANS, mapped);
          mfSyncMeta.loansFetchedAt = Date.now();
          return mapped;
        }
      } catch (e) {
        console.warn('Failed to fetch active loans from Supabase, using local cache:', e);
      }
      return localActive;
    })().finally(() => {
      mfSyncMeta.inFlightLoans = null;
    });
    mfSyncMeta.inFlightLoans = run;
    return run;
  },

  // On-demand fetch of CLOSED loans from Supabase (ONLY called when user explicitly opens the Close tab)
  fetchClosedLoansFromSupabase: async (): Promise<MFLoanRecord[]> => {
    const localClosed = getClosedLoansLocalRaw();
    try {
      const { data, error } = await fetchAllRowsPaginated('mf_loans', {
        orderColumn: 'closed_date_bs',
        filter: { column: 'status', op: 'eq', value: 'CLOSED' }
      });

      if (!error && Array.isArray(data)) {
        const mappedAll = data.map(r => mapRowToLoan(r as unknown as SupabaseLoanRow));
        const demoIds = mappedAll.filter(isLegacyDemoLoan).map(l => l.id);
        if (demoIds.length > 0) void bgPurgeDemoIds('mf_loans', demoIds);
        const mapped = mappedAll.filter(l => !isLegacyDemoLoan(l));
        saveClosedLoansLocalRaw(mapped);
        return mapped;
      }
    } catch (e) {
      console.warn('Failed to fetch closed loans from Supabase, using local archive:', e);
    }
    return localClosed;
  },

  addLoan: (loan: Omit<MFLoanRecord, 'id' | 'createdAt'>): MFLoanRecord => {
    assertDayNotEnded();
    const loans = microFinanceService.getLoans();
    const conflict = findUnclosedDuplicateLoan(loans, loan.memberId, loan.loanProduct);
    if (conflict) {
      throw new Error(
        `Cannot issue loan: Member (${loan.name} • ${loan.memberId}) already has an unclosed ${conflict.status} loan (${conflict.accountNo}) under "${conflict.loanProduct}". Please close the existing loan first.`
      );
    }
    const newLoan: MFLoanRecord = {
      ...loan,
      id: 'ln-' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newLoan, ...loans];
    microFinanceService.saveLoans(updated);
    // update member loan amount
    const members = microFinanceService.getMembers();
    const updatedMembers = members.map(m => m.memberId === newLoan.memberId ? { ...m, activeLoanAmount: m.activeLoanAmount + newLoan.remainingAmount } : m);
    microFinanceService.saveMembers(updatedMembers);
    void microFinanceService.upsertLoanToSupabase(newLoan);
    return newLoan;
  },

  updateLoan: (id: string, updates: Partial<MFLoanRecord>): MFLoanRecord[] => {
    assertDayNotEnded();
    if (updates.status === 'CLOSED') {
      const closedDateBs = normalizeBsDate(updates.closedDateBs || getTodayBsDate());
      const closedDate = updates.closedDate || new Date().toISOString().split('T')[0];
      const current = microFinanceService.getLoans().find(l => l.id === id);
      if (current) {
        const closedLoan: MFLoanRecord = {
          ...current,
          ...updates,
          status: 'CLOSED',
          remainingAmount: 0,
          closedDate,
          closedDateBs
        };
        mergeClosedLoanArchive(closedLoan);
        const remainingActive = microFinanceService.getLoans().filter(l => l.id !== id);
        microFinanceService.saveLoans(remainingActive);
        const members = microFinanceService.getMembers();
        const updatedMembers = members.map(m =>
          m.memberId === current.memberId
            ? { ...m, activeLoanAmount: Math.max(0, (m.activeLoanAmount || 0) - (current.remainingAmount || 0)) }
            : m
        );
        microFinanceService.saveMembers(updatedMembers);
        void microFinanceService.upsertLoanToSupabase(closedLoan);
        return remainingActive;
      }
    }

    let updatedLoanObj: MFLoanRecord | null = null;
    const loans = microFinanceService.getLoans().map(l => {
      if (l.id === id) {
        updatedLoanObj = { ...l, ...updates };
        return updatedLoanObj;
      }
      return l;
    });
    microFinanceService.saveLoans(loans);
    if (updatedLoanObj) {
      void microFinanceService.upsertLoanToSupabase(updatedLoanObj);
    }
    return loans;
  },

  // Close loan after maturity: keeps data permanently in Supabase + archive, removes from active Loan table list
  closeLoan: async (id: string, closedDateBs?: string, closedDateAd?: string): Promise<MFLoanRecord[]> => {
    assertDayNotEnded();
    const activeLoans = microFinanceService.getLoans();
    const target = activeLoans.find(l => l.id === id);
    if (!target) return activeLoans;

    const finalClosedBs = normalizeBsDate(closedDateBs || getTodayBsDate());
    const finalClosedAd = closedDateAd || new Date().toISOString().split('T')[0];

    const closedRecord: MFLoanRecord = {
      ...target,
      status: 'CLOSED',
      remainingAmount: 0,
      paidInstallments: target.totalInstallments || target.paidInstallments,
      closedDate: finalClosedAd,
      closedDateBs: finalClosedBs
    };

    // 1. Archive locally & remove from active list
    mergeClosedLoanArchive(closedRecord);
    const remainingActive = activeLoans.filter(l => l.id !== id);
    microFinanceService.saveLoans(remainingActive);

    // 2. Reduce member activeLoanAmount
    const members = microFinanceService.getMembers();
    const updatedMembers = members.map(m =>
      m.memberId === target.memberId
        ? { ...m, activeLoanAmount: Math.max(0, (m.activeLoanAmount || 0) - (target.remainingAmount || 0)) }
        : m
    );
    microFinanceService.saveMembers(updatedMembers);

    // 3. Persist permanently to Supabase (mf_loans + fallback)
    await microFinanceService.upsertLoanToSupabase(closedRecord);
    return remainingActive;
  },

  deleteLoan: (id: string): MFLoanRecord[] => {
    assertDayNotEnded();
    const loans = microFinanceService.getLoans().filter(l => l.id !== id);
    microFinanceService.saveLoans(loans);
    const remainingClosed = getClosedLoansLocalRaw().filter(l => l.id !== id);
    saveClosedLoansLocalRaw(remainingClosed);
    void microFinanceService.deleteLoanFromSupabase(id);
    return loans;
  },

  // On-demand Report Query: Fetches ONLY open (non-closed) loans eligible on selectedDateBs.
  // Closed loans are strictly excluded from all sheets regardless of report date.
  fetchLoansForReportDate: async (selectedDateBs: string): Promise<MFLoanRecord[]> => {
    const targetBs = normalizeBsDate(selectedDateBs);
    let activeLoans: MFLoanRecord[] = [];
    try {
      activeLoans = await microFinanceService.fetchActiveLoansFromSupabase();
    } catch {
      activeLoans = microFinanceService.getLoans();
    }

    const isEligibleForDate = (l: MFLoanRecord): boolean => {
      if (isLoanStatusClosed(l.status)) return false;
      const openBs = normalizeBsDate(l.loanDateBs || l.loanDate);
      if (openBs && targetBs && openBs > targetBs) return false;
      return true;
    };

    const resultMap = new Map<string, MFLoanRecord>();
    activeLoans.filter(isEligibleForDate).forEach(l => resultMap.set(l.id, l));
    return Array.from(resultMap.values());
  },

  // Bulk Import Helpers (Unique IDs + single atomic save + Supabase loan sync)
  bulkAddCenters: (items: Omit<MFCenter, 'id' | 'createdAt'>[]): MFCenter[] => {
    assertDayNotEnded();
    const existing = microFinanceService.getCenters();
    const today = new Date().toISOString().split('T')[0];
    const stamp = Date.now();
    const created: MFCenter[] = items.map((item, idx) => ({
      ...item,
      id: `cnt-${stamp}-${idx}`,
      createdAt: today
    }));
    const updated = [...created, ...existing];
    microFinanceService.saveCenters(updated);
    return updated;
  },

  bulkAddGroups: (items: Omit<MFSamuhGroup, 'id' | 'createdAt'>[]): MFSamuhGroup[] => {
    assertDayNotEnded();
    const existing = microFinanceService.getGroups();
    const today = new Date().toISOString().split('T')[0];
    const stamp = Date.now();
    const created: MFSamuhGroup[] = items.map((item, idx) => ({
      ...item,
      id: `grp-${stamp}-${idx}`,
      createdAt: today
    }));
    const updated = [...created, ...existing];
    microFinanceService.saveGroups(updated);
    return updated;
  },

  bulkAddMembers: (items: Omit<MFMember, 'id' | 'createdAt'>[]): MFMember[] => {
    assertDayNotEnded();
    const existing = microFinanceService.getMembers();
    const today = new Date().toISOString().split('T')[0];
    const stamp = Date.now();
    const seenMemberIds = new Set<string>();
    const seenCitizenships = new Set<string>();
    const created: MFMember[] = [];

    items.forEach((item, idx) => {
      const memKey = normalizeDuplicateMemberId(item.memberId);
      const citKey = normalizeCitizenshipKey(item.citizenshipNo);
      if (
        findDuplicateMember(existing, { memberId: item.memberId, citizenshipNo: item.citizenshipNo }) ||
        (memKey && seenMemberIds.has(memKey)) ||
        (citKey && seenCitizenships.has(citKey))
      ) {
        return;
      }
      if (memKey) seenMemberIds.add(memKey);
      if (citKey) seenCitizenships.add(citKey);
      created.push({
        ...item,
        id: `mem-${stamp}-${idx}`,
        createdAt: today
      });
    });

    if (created.length === 0) {
      return existing;
    }

    const updated = [...created, ...existing];
    microFinanceService.saveMembers(updated);

    // Increment group member counts in batch
    const groupAdds = new Map<string, number>();
    created.forEach(m => {
      if (m.samuhId) groupAdds.set(m.samuhId, (groupAdds.get(m.samuhId) || 0) + 1);
    });
    if (groupAdds.size > 0) {
      const groups = microFinanceService.getGroups().map(g =>
        groupAdds.has(g.id) ? { ...g, membersCount: (g.membersCount || 0) + (groupAdds.get(g.id) || 0) } : g
      );
      microFinanceService.saveGroups(groups);
    }
    return updated;
  },

  bulkAddSavings: (items: Omit<MFSavingsRecord, 'id' | 'createdAt'>[]): MFSavingsRecord[] => {
    assertDayNotEnded();
    const existing = microFinanceService.getSavings();
    const today = new Date().toISOString().split('T')[0];
    const stamp = Date.now();
    const created: MFSavingsRecord[] = [];
    const seenBatchKeys = new Set<string>();
    items.forEach((item, idx) => {
      if (!isSavingStatusClosed(item.status)) {
        const memKey = normalizeDuplicateMemberId(item.memberId);
        const prodKey = normalizeSavingProductKey(item.savingType);
        const batchKey = memKey && prodKey ? `${memKey}__${prodKey}` : '';
        if (
          findActiveDuplicateSaving(existing, item.memberId, item.savingType) ||
          (batchKey && seenBatchKeys.has(batchKey))
        ) {
          return;
        }
        if (batchKey) seenBatchKeys.add(batchKey);
      }
      const periodYears = resolveSavingPeriodYears(item);
      const maturityDateBs = resolveSavingMaturityDateBs({ ...item, periodYears });
      created.push({
        ...item,
        periodYears,
        maturityDateBs,
        id: `sav-${stamp}-${idx}`,
        createdAt: today
      });
    });
    const updated = [...created, ...existing];
    safeSetLocalStorage(STORAGE_KEYS.SAVINGS, updated);
    void bgUpsert('mf_savings', created.map(mapSavingToRow));
    notifySavingsUpdated();

    // Update member totalSavings in batch for ACTIVE (or legacy PAID) savings
    const memberAdds = new Map<string, number>();
    created.forEach(s => {
      if ((s.status === 'ACTIVE' || s.status === 'PAID') && s.memberId) {
        memberAdds.set(s.memberId, (memberAdds.get(s.memberId) || 0) + (Number(s.amount) || 0));
      }
    });
    if (memberAdds.size > 0) {
      const changedMembers: MFMember[] = [];
      const members = microFinanceService.getMembers().map(m => {
        if (memberAdds.has(m.memberId)) {
          const next = { ...m, totalSavings: (m.totalSavings || 0) + (memberAdds.get(m.memberId) || 0) };
          changedMembers.push(next);
          return next;
        }
        return m;
      });
      safeSetLocalStorage(STORAGE_KEYS.MEMBERS, members);
      if (changedMembers.length > 0) {
        void bgUpsert('mf_members', changedMembers.map(mapMemberToRow));
      }
    }
    return updated;
  },

  bulkAddLoans: async (items: Omit<MFLoanRecord, 'id' | 'createdAt'>[]): Promise<MFLoanRecord[]> => {
    assertDayNotEnded();
    const existingActive = microFinanceService.getLoans();
    const today = new Date().toISOString().split('T')[0];
    const stamp = Date.now();
    const created: MFLoanRecord[] = [];
    const seenBatchKeys = new Set<string>();
    items.forEach((item, idx) => {
      if (item.status !== 'CLOSED') {
        const key = `${String(item.memberId || '').trim().toLowerCase()}__${normalizeLoanProductKey(item.loanProduct)}`;
        if (findUnclosedDuplicateLoan(existingActive, item.memberId, item.loanProduct) || seenBatchKeys.has(key)) {
          return;
        }
        seenBatchKeys.add(key);
      }
      created.push({
        ...item,
        id: `ln-${stamp}-${idx}`,
        createdAt: today
      });
    });

    const activeCreated = created.filter(l => l.status !== 'CLOSED');
    const closedCreated = created.filter(l => l.status === 'CLOSED');

    const updatedActive = [...activeCreated, ...existingActive];
    microFinanceService.saveLoans(updatedActive);

    closedCreated.forEach(cl => {
      mergeClosedLoanArchive({
        ...cl,
        remainingAmount: 0,
        closedDate: cl.closedDate || today,
        closedDateBs: normalizeBsDate(cl.closedDateBs || getTodayBsDate())
      });
    });

    // Update member activeLoanAmount in batch for non-closed loans
    const memberLoanAdds = new Map<string, number>();
    activeCreated.forEach(l => {
      if (l.memberId) {
        memberLoanAdds.set(l.memberId, (memberLoanAdds.get(l.memberId) || 0) + (Number(l.remainingAmount) || 0));
      }
    });
    if (memberLoanAdds.size > 0) {
      const members = microFinanceService.getMembers().map(m =>
        memberLoanAdds.has(m.memberId)
          ? { ...m, activeLoanAmount: (m.activeLoanAmount || 0) + (memberLoanAdds.get(m.memberId) || 0) }
          : m
      );
      microFinanceService.saveMembers(members);
    }

    // Batch upsert all created loans exclusively to dedicated mf_loans table
    try {
      const rows = created.map(l => mapLoanToRow(l));
      const { error } = await supabase.from('mf_loans').upsert(rows, { onConflict: 'id' });
      if (error) {
        console.warn('Supabase bulk mf_loans upsert warning:', error.message);
      }
    } catch (e) {
      console.warn('Supabase bulk loan sync skipped:', e);
    }

    return updatedActive;
  },

  // Sheets (Reports) - never auto-seed default rows
  getSheets: (): MFCollectionSheet[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SHEETS);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          return parsed.filter((s: MFCollectionSheet) => !LEGACY_DEFAULT_SHEET_IDS.has(s.id));
        }
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  },

  saveSheets: (sheets: MFCollectionSheet[]): void => {
    localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(sheets));
    void bgUpsert('mf_collection_sheets', sheets.map(mapSheetToRow));
  },

  addSheet: (sheet: Omit<MFCollectionSheet, 'id' | 'createdAt'>): MFCollectionSheet => {
    assertDayNotEnded();
    const sheets = microFinanceService.getSheets();
    const newSheet: MFCollectionSheet = {
      ...sheet,
      id: 'cs-' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newSheet, ...sheets];
    localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(updated));
    void bgUpsert('mf_collection_sheets', [mapSheetToRow(newSheet)]);
    return newSheet;
  },

  deleteSheet: (id: string): MFCollectionSheet[] => {
    assertDayNotEnded();
    const sheets = microFinanceService.getSheets().filter(s => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(sheets));
    void bgDelete('mf_collection_sheets', id);
    return sheets;
  },

  // Permanent Signature Sheets - never auto-seed default rows
  getSignatureSheets: (): MFSignatureSheet[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SIGNATURE_SHEETS);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          return parsed.filter((s: MFSignatureSheet) => !LEGACY_DEFAULT_SIG_SHEET_IDS.has(s.id));
        }
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  },

  saveSignatureSheets: (sheets: MFSignatureSheet[]): void => {
    localStorage.setItem(STORAGE_KEYS.SIGNATURE_SHEETS, JSON.stringify(sheets));
    void bgUpsert('mf_signature_sheets', sheets.map(mapSigSheetToRow));
  },

  addSignatureSheet: (sheet: Omit<MFSignatureSheet, 'id' | 'createdAt'>): MFSignatureSheet => {
    assertDayNotEnded();
    const sheets = microFinanceService.getSignatureSheets();
    const newSheet: MFSignatureSheet = {
      ...sheet,
      id: 'sig-' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0]
    };
    const updated = [newSheet, ...sheets];
    localStorage.setItem(STORAGE_KEYS.SIGNATURE_SHEETS, JSON.stringify(updated));
    void bgUpsert('mf_signature_sheets', [mapSigSheetToRow(newSheet)]);
    return newSheet;
  },

  updateSignatureSheet: (id: string, updatedSheet: Partial<MFSignatureSheet>): MFSignatureSheet[] => {
    assertDayNotEnded();
    let changed: MFSignatureSheet | null = null;
    const sheets = microFinanceService.getSignatureSheets().map(s => {
      if (s.id === id) {
        changed = { ...s, ...updatedSheet };
        return changed;
      }
      return s;
    });
    localStorage.setItem(STORAGE_KEYS.SIGNATURE_SHEETS, JSON.stringify(sheets));
    if (changed) void bgUpsert('mf_signature_sheets', [mapSigSheetToRow(changed)]);
    return sheets;
  },

  deleteSignatureSheet: (id: string): MFSignatureSheet[] => {
    assertDayNotEnded();
    const sheets = microFinanceService.getSignatureSheets().filter(s => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.SIGNATURE_SHEETS, JSON.stringify(sheets));
    void bgDelete('mf_signature_sheets', id);
    return sheets;
  },

  // Deposit Sheets (Group member Saving & Loan deposit entry records)
  getDepositSheets: (): MFDepositSheet[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DEPOSIT_SHEETS);
      if (data !== null) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed as MFDepositSheet[];
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  },

  saveDepositSheets: (sheets: MFDepositSheet[]): void => {
    safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, sheets);
    void bgUpsert('mf_deposit_sheets', sheets.map(mapDepositSheetToRow));
  },

  upsertDepositSheetAsync: async (
    sheet: Omit<MFDepositSheet, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): Promise<{
    savedSheet: MFDepositSheet;
    allSheets: MFDepositSheet[];
    syncedToCloud: boolean;
    cloudError?: string;
  }> => {
    const { savedSheet, allSheets } = microFinanceService.upsertDepositSheet(sheet, { skipBgSync: true });
    if (!supabase) {
      return { savedSheet, allSheets, syncedToCloud: false, cloudError: 'Supabase client is not configured.' };
    }
    try {
      const row = mapDepositSheetToRow(savedSheet);
      const { error } = await supabase
        .from('mf_deposit_sheets')
        .upsert([row], { onConflict: 'id' });
      if (error) {
        console.error('Supabase mf_deposit_sheets upsert error:', error);
        return { savedSheet, allSheets, syncedToCloud: false, cloudError: error.message };
      }
      return { savedSheet, allSheets, syncedToCloud: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Supabase mf_deposit_sheets upsert exception:', err);
      return { savedSheet, allSheets, syncedToCloud: false, cloudError: msg };
    }
  },

  upsertDepositSheet: (
    sheet: Omit<MFDepositSheet, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
    options?: { skipBgSync?: boolean }
  ): { savedSheet: MFDepositSheet; allSheets: MFDepositSheet[] } => {
    assertDayNotEnded();
    const existing = microFinanceService.getDepositSheets();
    const nowIso = new Date().toISOString();
    const existingIdx = existing.findIndex(
      s =>
        (sheet.id && s.id === sheet.id) ||
        (s.groupId === sheet.groupId && s.dateBs === sheet.dateBs)
    );

    if (existingIdx >= 0) {
      const prev = existing[existingIdx];
      const updatedSheet: MFDepositSheet = {
        ...prev,
        ...sheet,
        id: prev.id,
        sheetNo: prev.sheetNo || sheet.sheetNo,
        createdAt: prev.createdAt,
        updatedAt: nowIso
      };
      const allSheets = existing.map((s, idx) => (idx === existingIdx ? updatedSheet : s));
      safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, allSheets);
      if (!options?.skipBgSync) {
        void bgUpsert('mf_deposit_sheets', [mapDepositSheetToRow(updatedSheet)]);
      }
      return { savedSheet: updatedSheet, allSheets };
    }

    const newSheet: MFDepositSheet = {
      ...sheet,
      id: sheet.id || `dep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: sheet.createdAt || nowIso.split('T')[0],
      updatedAt: nowIso
    };
    const allSheets = [newSheet, ...existing];
    safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, allSheets);
    if (!options?.skipBgSync) {
      void bgUpsert('mf_deposit_sheets', [mapDepositSheetToRow(newSheet)]);
    }
    return { savedSheet: newSheet, allSheets };
  },

  deleteDepositSheet: (id: string, options?: { skipBgSync?: boolean }): MFDepositSheet[] => {
    assertDayNotEnded();
    const sheets = microFinanceService.getDepositSheets().filter(s => s.id !== id);
    safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, sheets);
    if (!options?.skipBgSync) {
      void bgDelete('mf_deposit_sheets', id);
    }
    return sheets;
  },

  deleteDepositSheetAsync: async (
    id: string
  ): Promise<{ allSheets: MFDepositSheet[]; syncedToCloud: boolean; cloudError?: string }> => {
    const allSheets = microFinanceService.deleteDepositSheet(id, { skipBgSync: true });
    if (!supabase || !id) {
      return { allSheets, syncedToCloud: false, cloudError: 'Supabase client is not configured.' };
    }
    try {
      const { error } = await supabase.from('mf_deposit_sheets').delete().eq('id', id);
      if (error) {
        console.error('Supabase mf_deposit_sheets delete error:', error);
        return { allSheets, syncedToCloud: false, cloudError: error.message };
      }
      return { allSheets, syncedToCloud: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { allSheets, syncedToCloud: false, cloudError: msg };
    }
  },

  fetchDepositSheetsFromSupabase: async (): Promise<MFDepositSheet[]> => {
    const localSheets = microFinanceService.getDepositSheets();
    if (!supabase) return localSheets;
    try {
      const res = await fetchAllRowsPaginated('mf_deposit_sheets');
      if (!res.error && Array.isArray(res.data)) {
        const remoteSheets = res.data.map(mapRowToDepositSheet);
        const remoteIds = new Set(remoteSheets.map(s => s.id));
        const unsyncedLocal = localSheets.filter(s => s.id && !remoteIds.has(s.id));

        // Automatically push any locally saved deposit sheets that are not yet in Supabase
        if (unsyncedLocal.length > 0) {
          const { error: pushErr } = await supabase
            .from('mf_deposit_sheets')
            .upsert(unsyncedLocal.map(mapDepositSheetToRow), { onConflict: 'id' });
          if (pushErr) {
            console.warn('Supabase mf_deposit_sheets auto-push warning:', pushErr.message);
          }
        }

        const merged = [...unsyncedLocal, ...remoteSheets];
        safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, merged);
        return merged;
      }
    } catch (err) {
      console.warn('Supabase mf_deposit_sheets fetch failed, using local cache:', err);
    }
    return localSheets;
  },

  // Settings
  getSettings: (): MFSettings => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.error(e);
    }
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    return DEFAULT_SETTINGS;
  },

  saveSettings: (settings: MFSettings): void => {
    assertDayNotEnded();
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    void bgUpsert('mf_settings', [{ id: 'mf_general_settings', data: settings, updated_at: new Date().toISOString() }]);
  },

  // ID Card Settings (persisted to localStorage + Supabase mf_settings id='mf_id_card_settings')
  getIdCardSettings: (): MFIdCardSettings | null => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ID_CARD_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return parsed as MFIdCardSettings;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  },

  saveIdCardSettingsAsync: async (
    settings: MFIdCardSettings
  ): Promise<{ saved: MFIdCardSettings; syncedToCloud: boolean; cloudError?: string }> => {
    const nowIso = new Date().toISOString();
    const payload: MFIdCardSettings = {
      ...settings,
      updatedAt: nowIso
    };
    safeSetLocalStorage(STORAGE_KEYS.ID_CARD_SETTINGS, payload);

    if (!supabase) {
      return { saved: payload, syncedToCloud: false, cloudError: 'Supabase client is not configured.' };
    }
    try {
      const { error } = await supabase
        .from('mf_settings')
        .upsert(
          [{ id: 'mf_id_card_settings', data: payload, updated_at: nowIso }],
          { onConflict: 'id' }
        );
      if (error) {
        console.error('Supabase mf_id_card_settings upsert error:', error);
        return { saved: payload, syncedToCloud: false, cloudError: error.message };
      }
      return { saved: payload, syncedToCloud: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Supabase mf_id_card_settings upsert exception:', err);
      return { saved: payload, syncedToCloud: false, cloudError: msg };
    }
  },

  fetchIdCardSettingsFromSupabase: async (): Promise<MFIdCardSettings | null> => {
    const localSettings = microFinanceService.getIdCardSettings();
    if (!supabase) return localSettings;
    try {
      const { data, error } = await supabase
        .from('mf_settings')
        .select('data')
        .eq('id', 'mf_id_card_settings')
        .maybeSingle();

      if (!error && data?.data && typeof data.data === 'object') {
        const remote = data.data as MFIdCardSettings;
        safeSetLocalStorage(STORAGE_KEYS.ID_CARD_SETTINGS, remote);
        return remote;
      }

      if (!error && !data && localSettings) {
        await supabase
          .from('mf_settings')
          .upsert(
            [{ id: 'mf_id_card_settings', data: localSettings, updated_at: localSettings.updatedAt || new Date().toISOString() }],
            { onConflict: 'id' }
          );
      }
    } catch (err) {
      console.warn('Supabase mf_id_card_settings fetch failed, using local cache:', err);
    }
    return localSettings;
  },

  // Hydrate ALL Micro-Finance entities from Supabase (cached & deduplicated to minimize Supabase egress)
  fetchAllFromSupabase: async (options?: { force?: boolean }): Promise<{
    centers: MFCenter[];
    groups: MFSamuhGroup[];
    members: MFMember[];
    savings: MFSavingsRecord[];
    loans: MFLoanRecord[];
    sheets: MFCollectionSheet[];
    signatureSheets: MFSignatureSheet[];
    settings: MFSettings;
  }> => {
    const getLocalSnapshot = () => ({
      centers: microFinanceService.getCenters(),
      groups: microFinanceService.getGroups(),
      members: microFinanceService.getMembers(),
      savings: microFinanceService.getSavings(),
      loans: microFinanceService.getLoans(),
      sheets: microFinanceService.getSheets(),
      signatureSheets: microFinanceService.getSignatureSheets(),
      settings: microFinanceService.getSettings()
    });

    if (!supabase) {
      return getLocalSnapshot();
    }

    if (!options?.force) {
      if (mfSyncMeta.inFlightAll) return mfSyncMeta.inFlightAll;
      if (mfSyncMeta.allFetchedAt > 0 && Date.now() - mfSyncMeta.allFetchedAt < MF_ALL_FETCH_TTL_MS) {
        return getLocalSnapshot();
      }
    }

    const localCenters = microFinanceService.getCenters();
    const localGroups = microFinanceService.getGroups();
    const localMembers = microFinanceService.getMembers();
    const localSavings = microFinanceService.getSavings();
    const localSheets = microFinanceService.getSheets();
    const localSigSheets = microFinanceService.getSignatureSheets();
    const localSettings = microFinanceService.getSettings();

    const run = (async () => {
      try {
        const [
          cRes,
          gRes,
          mRes,
          sRes,
          shRes,
          sigRes,
          depRes,
          setRes,
          loans
        ] = await Promise.all([
          fetchAllRowsPaginated('mf_centers'),
          fetchAllRowsPaginated('mf_groups'),
          fetchAllRowsPaginated('mf_members'),
          fetchAllRowsPaginated('mf_savings'),
          fetchAllRowsPaginated('mf_collection_sheets'),
          fetchAllRowsPaginated('mf_signature_sheets'),
          fetchAllRowsPaginated('mf_deposit_sheets'),
          supabase.from('mf_settings').select('data').eq('id', 'mf_general_settings').maybeSingle(),
          microFinanceService.fetchActiveLoansFromSupabase({ force: options?.force })
        ]);

        let centers = localCenters;
        if (!cRes.error && Array.isArray(cRes.data)) {
          const mapped = cRes.data.map(mapRowToCenter);
          const demoIds = mapped.filter(isLegacyDemoCenter).map(c => c.id);
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_centers', demoIds);
          centers = mapped.filter(c => !isLegacyDemoCenter(c));
          safeSetLocalStorage(STORAGE_KEYS.CENTERS, centers);
        }

        let groups = localGroups;
        if (!gRes.error && Array.isArray(gRes.data)) {
          const mapped = gRes.data.map(mapRowToGroup);
          const demoIds = mapped.filter(isLegacyDemoGroup).map(g => g.id);
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_groups', demoIds);
          groups = mapped.filter(g => !isLegacyDemoGroup(g));
          safeSetLocalStorage(STORAGE_KEYS.GROUPS, groups);
        }

        let members = localMembers;
        if (!mRes.error && Array.isArray(mRes.data)) {
          const mapped = mRes.data.map(mapRowToMember);
          const demoIds = mapped.filter(isLegacyDemoMember).map(m => m.id);
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_members', demoIds);
          members = mapped.filter(m => !isLegacyDemoMember(m));
          safeSetLocalStorage(STORAGE_KEYS.MEMBERS, members);
        }

        let savings = localSavings;
        if (!sRes.error && Array.isArray(sRes.data)) {
          const mapped = sRes.data.map(mapRowToSaving);
          const demoIds = mapped.filter(isLegacyDemoSaving).map(s => s.id);
          if (demoIds.length > 0) void bgPurgeDemoIds('mf_savings', demoIds);
          savings = mapped.filter(s => !isLegacyDemoSaving(s));
          safeSetLocalStorage(STORAGE_KEYS.SAVINGS, savings);
          mfSyncMeta.savingsFetchedAt = Date.now();
        }

        // Sync mf_collection_sheets directly from Supabase (authoritative, no auto-default seeding)
        let sheets = localSheets;
        if (!shRes.error && Array.isArray(shRes.data)) {
          sheets = shRes.data.map(mapRowToSheet);
          safeSetLocalStorage(STORAGE_KEYS.SHEETS, sheets);
        }

        // Sync mf_signature_sheets directly from Supabase (authoritative, no auto-default seeding)
        let signatureSheets = localSigSheets;
        if (!sigRes.error && Array.isArray(sigRes.data)) {
          signatureSheets = sigRes.data.map(mapRowToSigSheet);
          safeSetLocalStorage(STORAGE_KEYS.SIGNATURE_SHEETS, signatureSheets);
        }

        // Sync mf_deposit_sheets with Supabase (merge & push any unsynced local sheets)
        if (!depRes.error && Array.isArray(depRes.data)) {
          const remoteDepositSheets = depRes.data.map(mapRowToDepositSheet);
          const remoteDepIds = new Set(remoteDepositSheets.map(s => s.id));
          const localDepositSheets = microFinanceService.getDepositSheets();
          const unsyncedDepositSheets = localDepositSheets.filter(s => s.id && !remoteDepIds.has(s.id));
          if (unsyncedDepositSheets.length > 0) {
            void bgUpsert('mf_deposit_sheets', unsyncedDepositSheets.map(mapDepositSheetToRow));
          }
          safeSetLocalStorage(STORAGE_KEYS.DEPOSIT_SHEETS, [...unsyncedDepositSheets, ...remoteDepositSheets]);
        }

        let settings = localSettings;
        if (!setRes.error && setRes.data?.data) {
          settings = { ...DEFAULT_SETTINGS, ...(setRes.data.data as Partial<MFSettings>) };
          safeSetLocalStorage(STORAGE_KEYS.SETTINGS, settings);
        }

        mfSyncMeta.allFetchedAt = Date.now();
        return { centers, groups, members, savings, loans, sheets, signatureSheets, settings };
      } catch (err) {
        console.warn('Supabase MF fetchAll failed, using local cache:', err);
        return {
          centers: localCenters,
          groups: localGroups,
          members: localMembers,
          savings: localSavings,
          loans: microFinanceService.getLoans(),
          sheets: localSheets,
          signatureSheets: localSigSheets,
          settings: localSettings
        };
      }
    })().finally(() => {
      mfSyncMeta.inFlightAll = null;
    });

    mfSyncMeta.inFlightAll = run;
    return run;
  }
};
