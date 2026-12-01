// Formatting helpers. Amounts are whole taka; dates are shown in Bangladesh time.
export const taka = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : '৳' + Math.round(Number(n)).toLocaleString('en-IN'));

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });

export const fmtDate = (d) => (d ? dateFmt.format(new Date(d)) : '—');
export const fmtShort = (d) => (d ? shortFmt.format(new Date(d)) : '—');
export const fmtTime = (d) => (d ? timeFmt.format(new Date(d)) : '');
export const fmtDateTime = (d) => (d ? fmtShort(d) + ', ' + fmtTime(d) : '—');
// "2026-11-14" -> "Saturday 14 November"
export const fmtMeeting = (iso) => (iso ? dayFmt.format(new Date(iso + 'T12:00:00+06:00')) : '—');

export function timeAgo(d) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 7 * 86400) return Math.floor(s / 86400) + ' d ago';
  return fmtShort(d);
}

// 1990261234567 -> "1990 261 234 567"
export const groupNid = (nid) => String(nid || '').replace(/\D/g, '').replace(/(\d{4})(\d{0,3})(\d{0,3})(\d{0,7})/, (m, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

export const initials = (name) => String(name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export const ENTRY_LABEL = { savings_deposit: 'Savings deposit', instalment_payment: 'Instalment', reversal: 'Reversal' };
export const CATEGORY_LABEL = { loan: 'Loan', payment: 'Payment', staff: 'Staff behaviour', other: 'Other' };
