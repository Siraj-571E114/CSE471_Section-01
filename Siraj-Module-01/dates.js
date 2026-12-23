// Date helpers. Samity meetings are planned by calendar day in Bangladesh time (UTC+6).
const { WEEKDAYS } = require('../config');

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

const dhakaToday = (now = new Date()) => new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);

function isIsoDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const weekdayOf = (iso) => WEEKDAYS[new Date(iso + 'T00:00:00Z').getUTCDay()];

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Most recent meeting on or before `today`, and the next one on or after it.
function lastMeetingDate(meetingDay, today = dhakaToday()) {
  for (let i = 0; i < 7; i++) if (weekdayOf(addDays(today, -i)) === meetingDay) return addDays(today, -i);
  return today;
}
function nextMeetingDate(meetingDay, today = dhakaToday()) {
  for (let i = 0; i < 7; i++) if (weekdayOf(addDays(today, i)) === meetingDay) return addDays(today, i);
  return today;
}

// Start and end of a Dhaka calendar day as real Date objects.
const dayStart = (iso) => new Date(iso + 'T00:00:00.000+06:00');
const dayEnd = (iso) => new Date(iso + 'T23:59:59.999+06:00');

// Module 3 helpers
// The Dhaka calendar day of any Date ("2026-12-09").
const dhakaDate = (d) => new Date(new Date(d).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
// Whole days from a to b (both "YYYY-MM-DD"); negative if b is earlier.
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
// Same day n months later; the 29th-31st become the last day of a shorter month.
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}
// Noon in Dhaka on that day, the time used for due dates so they never slip a day across time zones.
const noonOf = (iso) => new Date(iso + 'T12:00:00+06:00');

module.exports = { dhakaToday, isIsoDate, weekdayOf, addDays, lastMeetingDate, nextMeetingDate, dayStart, dayEnd, dhakaDate, daysBetween, addMonths, noonOf };
