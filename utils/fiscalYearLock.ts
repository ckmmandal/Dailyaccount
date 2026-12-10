import { FiscalYearClosureRecord, SystemSettings } from '../types';

export interface NepaliFiscalYearRange {
  fiscalYear: string; // e.g. "2082/83"
  startYearBs: number; // e.g. 2082
  endYearBs: number; // e.g. 2083
  startDateBs: string; // e.g. "2082-04-01"
  endDateBs: string; // e.g. "2083-03-32"
  nextFiscalYear: string; // e.g. "2083/84"
  nextStartDateBs: string; // e.g. "2083-04-01"
}

/**
 * Formats a start BS year (e.g. 2082) as Nepali Fiscal Year label "2082/83".
 */
export function formatFiscalYearLabel(startYearBs: number): string {
  const endShort = String((startYearBs + 1) % 100).padStart(2, '0');
  return `${startYearBs}/${endShort}`;
}

/**
 * Resolves the Nepali Fiscal Year (Shrawan 1 to Ashadh End) for any normalized BS date "YYYY-MM-DD".
 */
export function getNepaliFiscalYearForDate(bsDateStr: string): NepaliFiscalYearRange {
  const match = String(bsDateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const year = match ? Number(match[1]) : 2082;
  const month = match ? Number(match[2]) : 4;
  const startYearBs = month >= 4 ? year : year - 1;
  return getFiscalYearRangeBs(formatFiscalYearLabel(startYearBs));
}

/**
 * Parses a Nepali Fiscal Year label (e.g. "2082/83" or "2082/2083") into its BS date boundaries.
 */
export function getFiscalYearRangeBs(fiscalYear: string): NepaliFiscalYearRange {
  const m = String(fiscalYear || '').trim().match(/^(\d{4})/);
  const startYearBs = m ? Number(m[1]) : 2082;
  const endYearBs = startYearBs + 1;
  return {
    fiscalYear: formatFiscalYearLabel(startYearBs),
    startYearBs,
    endYearBs,
    startDateBs: `${startYearBs}-04-01`,
    endDateBs: `${endYearBs}-03-32`,
    nextFiscalYear: formatFiscalYearLabel(endYearBs),
    nextStartDateBs: `${endYearBs}-04-01`,
  };
}

/**
 * Returns a clean ordered list of selectable Nepali Fiscal Years around the current BS date.
 */
export function listSelectableFiscalYears(todayBs: string): NepaliFiscalYearRange[] {
  const current = getNepaliFiscalYearForDate(todayBs);
  const startMin = Math.max(2075, current.startYearBs - 4);
  const startMax = current.startYearBs + 1;
  const list: NepaliFiscalYearRange[] = [];
  for (let y = startMax; y >= startMin; y--) {
    list.push(getFiscalYearRangeBs(formatFiscalYearLabel(y)));
  }
  return list;
}

/**
 * Finds the matching LOCKED fiscal year closure or custom audit cutoff date covering a normalized BS date.
 */
export function findFiscalYearLockForDate(
  normalizedBsDate: string,
  settings?: SystemSettings | null
): { locked: boolean; reasonLabel?: string; cutoffDateBs?: string; fiscalYear?: string } {
  if (!settings || !normalizedBsDate || !/^\d{4}-\d{2}-\d{2}$/.test(normalizedBsDate)) {
    return { locked: false };
  }

  const closures: FiscalYearClosureRecord[] = Array.isArray(settings.fiscalYearClosures)
    ? settings.fiscalYearClosures
    : [];

  for (const closure of closures) {
    if (!closure || closure.status !== 'LOCKED') continue;
    if (
      closure.startDateBs &&
      closure.endDateBs &&
      normalizedBsDate >= closure.startDateBs &&
      normalizedBsDate <= closure.endDateBs
    ) {
      return {
        locked: true,
        fiscalYear: closure.fiscalYear,
        cutoffDateBs: closure.endDateBs,
        reasonLabel: `Fiscal Year ${closure.fiscalYear} (${closure.startDateBs} to ${closure.endDateBs})`
      };
    }
  }

  const cutoff = String(settings.fiscalYearLockThroughDateBs || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cutoff) && normalizedBsDate <= cutoff) {
    const fy = getNepaliFiscalYearForDate(normalizedBsDate).fiscalYear;
    return {
      locked: true,
      fiscalYear: fy,
      cutoffDateBs: cutoff,
      reasonLabel: `Audit-Lock Cutoff through ${cutoff} BS`
    };
  }

  return { locked: false };
}

/**
 * Computes the effective highest locked BS cutoff date from both explicit cutoff and locked FY closures.
 */
export function getEffectiveAuditLockCutoffBs(settings?: SystemSettings | null): string {
  if (!settings) return '';
  let maxDate = '';
  const explicit = String(settings.fiscalYearLockThroughDateBs || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(explicit)) {
    maxDate = explicit;
  }
  const closures = Array.isArray(settings.fiscalYearClosures) ? settings.fiscalYearClosures : [];
  for (const c of closures) {
    if (c?.status === 'LOCKED' && /^\d{4}-\d{2}-\d{2}$/.test(c.endDateBs || '')) {
      if (!maxDate || c.endDateBs > maxDate) {
        maxDate = c.endDateBs;
      }
    }
  }
  return maxDate;
}

export function buildFiscalYearLockedMessage(
  normalizedBsDate: string,
  lockInfo: { reasonLabel?: string; fiscalYear?: string; cutoffDateBs?: string }
): string {
  const scope = lockInfo.fiscalYear
    ? `Fiscal Year ${lockInfo.fiscalYear}`
    : lockInfo.reasonLabel || 'Closed Fiscal Period';
  const cutoffNote = lockInfo.cutoffDateBs ? ` (locked through ${lockInfo.cutoffDateBs} BS)` : '';
  return `Audit-Locked Period: ${scope}${cutoffNote}. Adding, editing, or deleting entries for ${normalizedBsDate} is strictly prohibited. (अडिट-लक गरिएको आर्थिक वर्ष/अवधिमा मिति ${normalizedBsDate} को डाटा प्रविष्टि वा परिवर्तन गर्न मिल्दैन।)`;
}
