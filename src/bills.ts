import type { BillField, UtilityBill } from './types';

export const VALID_FIELDS: readonly BillField[] = [
  'amount_due',
  'due_date',
  'account',
  'billing_period',
];
export const DEFAULT_FIELDS: readonly BillField[] = [...VALID_FIELDS];

export const FIELD_LABELS: Record<BillField, string> = {
  amount_due: 'Amount Due',
  due_date: 'Due Date',
  account: 'Account Number',
  billing_period: 'Billing Period',
};

const FIELD_ALIASES: Record<string, BillField> = {
  amount: 'amount_due',
  amountdue: 'amount_due',
  amount_due: 'amount_due',
  due: 'due_date',
  duedate: 'due_date',
  due_date: 'due_date',
  account: 'account',
  accountnumber: 'account',
  account_number: 'account',
  billing: 'billing_period',
  billingperiod: 'billing_period',
  billing_period: 'billing_period',
  period: 'billing_period',
};

export const isBillField = (value: unknown): value is BillField =>
  (VALID_FIELDS as readonly unknown[]).includes(value);

export function normalizeFieldKey(value: unknown): BillField | null {
  if (value === undefined || value === null) {
    return null;
  }

  const lower = `${value}`.toLowerCase().trim();
  if (!lower) {
    return null;
  }

  const simple = lower.replace(/[\s-]+/g, '_');
  const sanitized = simple.replace(/[^a-z_]/g, '');
  const candidates = [lower, simple, sanitized];

  for (const candidate of candidates) {
    if (isBillField(candidate)) {
      return candidate;
    }
    if (Object.prototype.hasOwnProperty.call(FIELD_ALIASES, candidate)) {
      return FIELD_ALIASES[candidate];
    }
  }

  return null;
}

/** Accepts an array or a comma-separated string; returns canonical keys or null for "use defaults". */
export function normalizeFields(fields: unknown): BillField[] | null {
  if (fields === undefined || fields === null || fields === '') {
    return null;
  }

  let list: unknown[];
  if (Array.isArray(fields)) {
    list = fields;
  } else if (typeof fields === 'string') {
    list = fields
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  } else {
    return null;
  }

  const seen = new Set<BillField>();
  const normalized: BillField[] = [];

  list.forEach((item) => {
    const key = normalizeFieldKey(item);
    if (key && !seen.has(key)) {
      seen.add(key);
      normalized.push(key);
    }
  });

  return normalized.length ? normalized : null;
}

export function normalizeString(value: unknown): string {
  return `${value}`
    .toLowerCase()
    .replace(/[_\s-]+/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function matchesProvider(bill: UtilityBill | null | undefined, filter: unknown): boolean {
  if (!bill || !filter) {
    return false;
  }

  const rawFilter = `${filter}`.toLowerCase().trim();
  const normalizedFilter = normalizeString(filter);

  const candidates = [
    bill.provider,
    bill.provider_name,
    bill.providerName,
    bill.from,
    bill.subject,
    bill.from_address,
  ]
    .filter(Boolean)
    .map((value) => `${value}`);

  return candidates.some((candidate) => {
    const lower = candidate.toLowerCase();
    if (lower === rawFilter || lower.includes(rawFilter)) {
      return true;
    }

    const normalizedCandidate = normalizeString(candidate);
    return (
      normalizedCandidate === normalizedFilter || normalizedCandidate.includes(normalizedFilter)
    );
  });
}

/** Provider filter (falls back to every bill when nothing matches), then optional index pick. */
export function collectBills(
  bills: UtilityBill[],
  provider: unknown,
  billIndex: number | undefined,
): UtilityBill[] {
  if (!Array.isArray(bills) || bills.length === 0) {
    return [];
  }

  let filtered = bills;
  if (provider) {
    filtered = bills.filter((item) => matchesProvider(item, provider));
    if (filtered.length === 0) {
      filtered = bills;
    }
  }

  if (billIndex !== undefined && Number.isInteger(billIndex)) {
    if (billIndex >= 0 && billIndex < filtered.length) {
      return [filtered[billIndex]];
    }
    return [];
  }

  return filtered;
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `new Date('2026-12-20')` is UTC midnight, which shows as the previous day west of UTC.
 * Bare YYYY-MM-DD values are calendar dates, so build them as local midnight instead.
 * Anything else (full timestamps) is passed to the Date constructor unchanged.
 */
export function parseBillDate(value: unknown): Date {
  const match = typeof value === 'string' ? DATE_ONLY_RE.exec(value.trim()) : null;
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(value as string);
}
