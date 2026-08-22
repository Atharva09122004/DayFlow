import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes safely */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Generate two-letter company prefix from company name */
export function companyPrefix(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return (words[0][0] + words[0][1]).toUpperCase().slice(0, 2);
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Generate a DiceBear avatar URL from a seed string */
export function dicebearAvatar(seed: string, style: 'initials' | 'bottts' | 'avataaars' = 'initials'): string {
  const encoded = encodeURIComponent(seed);
  return `https://api.dicebear.com/8.x/${style}/svg?seed=${encoded}&backgroundColor=4f46e5,7c3aed,059669,d97706&backgroundType=gradientLinear&radius=50`;
}

/** Format a number as Indian currency */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Format a date string as "22 Aug 2026" */
export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Format a datetime string as "9:30 AM" */
export function formatTime(datetimeStr: string | null | undefined): string {
  if (!datetimeStr) return '—';
  return new Date(datetimeStr).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** Return "X hours Y minutes" from numeric hours */
export function formatHours(hours: number): string {
  if (!hours || hours === 0) return '—';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Get month name from number 1-12 */
export function monthName(month: number): string {
  return new Date(2000, month - 1, 1).toLocaleDateString('en-IN', { month: 'long' });
}

/** Get all days in a given month/year */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Today's date as YYYY-MM-DD string */
export function today(): string {
  return new Date().toISOString().split('T')[0];
}

/** Compute net pay from components (mirrors compute_net_pay SQL function) */
export function computeNetPayLocal(wage: number, components: Array<{
  name: string; category: string; type: string; value: number; of: string;
}>): number {
  let baseAmount = 0;
  let totalEarning = 0;
  let totalDeduction = 0;

  // First pass: find Base
  for (const comp of components) {
    if (comp.name === 'Base') {
      baseAmount = comp.type === 'percent' ? (wage * comp.value) / 100 : comp.value;
      break;
    }
  }

  // Second pass: compute all
  for (const comp of components) {
    let amt: number;
    if (comp.type === 'percent' && comp.of === 'base') {
      amt = (baseAmount * comp.value) / 100;
    } else if (comp.type === 'percent') {
      amt = (wage * comp.value) / 100;
    } else {
      amt = comp.value;
    }

    if (comp.category === 'earning') {
      totalEarning += amt;
    } else {
      totalDeduction += amt;
    }
  }

  return Math.round((totalEarning - totalDeduction) * 100) / 100;
}

/** Generate a random secure-ish temporary password */
export function generateTempPassword(length = 10): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/** Pad a number to 4 digits with leading zeros */
export function padSeq(n: number): string {
  return String(n).padStart(4, '0');
}

/** Sleep for ms milliseconds */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Truncate a string to maxLen characters */
export function truncate(str: string, maxLen = 30): string {
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}

/** Get relative time string like "2 minutes ago" */
export function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
