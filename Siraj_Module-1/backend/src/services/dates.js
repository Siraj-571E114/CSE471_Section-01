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

module.exports = { dhakaToday, isIsoDate, weekdayOf, addDays, lastMeetingDate, nextMeetingDate, dayStart, dayEnd };
