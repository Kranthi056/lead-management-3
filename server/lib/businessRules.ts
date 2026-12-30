// Canonical Phase 1D Business Rules for backend enforcement & validation.
// Keep mirrored with src/lib/businessRules.ts.

export const DEFAULT_BUSINESS_TIMEZONE = 'Asia/Kolkata';

export function todayInTimezone(tz: string = DEFAULT_BUSINESS_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export type FollowUpClassification =
  | 'overdue'
  | 'due_today'
  | 'upcoming'
  | 'none'
  | 'closed';

export function classifyFollowUp(
  nextFollowUp: string | null | undefined,
  leadIsOpen: boolean,
  refToday: string = todayInTimezone(),
): FollowUpClassification {
  if (!leadIsOpen) return 'closed';
  const d = String(nextFollowUp || '').slice(0, 10);
  if (!d) return 'none';
  if (d < refToday) return 'overdue';
  if (d === refToday) return 'due_today';
  return 'upcoming';
}

export const MEETING_STATUSES = [
  'Planned',
  'Confirmed',
  'Completed',
  'Cancelled',
  'Rescheduled',
  'Missed',
] as const;

export const MEETING_OUTCOMES = [
  'Interested',
  'Not interested',
  'Requires more information',
  'Decision pending',
  'Proposal/quotation requested',
  'Demo required',
  'Follow-up meeting required',
  'Converted',
  'Not attended',
] as const;

export const isMeetingCompleted = (status: string): boolean => status === 'Completed';
export const isMeetingMissed = (status: string): boolean => status === 'Missed';
export const isMeetingCancelled = (status: string): boolean => status === 'Cancelled';

export function validateMeetingRecord(input: {
  status: string;
  outcome?: string | null;
  rescheduledFromId?: string | null;
}): { valid: true } | { valid: false; error: string } {
  const { status, outcome } = input;
  if (!(MEETING_STATUSES as readonly string[]).includes(status)) {
    return { valid: false, error: `Invalid meeting status: ${status}` };
  }

  const trimmedOutcome = String(outcome || '').trim();
  if (trimmedOutcome) {
    if (trimmedOutcome === 'Cancelled' || trimmedOutcome === 'Rescheduled') {
      return {
        valid: false,
        error: 'Cancelled and Rescheduled are meeting statuses only and cannot be recorded as outcomes.',
      };
    }
    if (!(MEETING_OUTCOMES as readonly string[]).includes(trimmedOutcome)) {
      return { valid: false, error: `Invalid meeting outcome: ${trimmedOutcome}` };
    }
  }

  if (status === 'Completed' && !trimmedOutcome) {
    return { valid: false, error: 'A meeting marked Completed must include an actual outcome.' };
  }

  if (status === 'Rescheduled' && input.rescheduledFromId !== undefined && !input.rescheduledFromId) {
    return {
      valid: false,
      error: 'Rescheduled meetings must retain a reference to the previous appointment.',
    };
  }

  return { valid: true };
}

export const APPROVAL_STATUSES = ['pending_review', 'approved', 'rejected'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export function normalizeNameKey(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}
