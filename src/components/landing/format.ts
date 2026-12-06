import type { EventSettings } from '@/lib/api';

const TZ = 'America/Argentina/Buenos_Aires';
// Argentina no tiene horario de verano: UTC-3 todo el año.
const TZ_OFFSET = '-03:00';

function toDate(date: string): Date | null {
  const d = new Date(`${date}T12:00:00${TZ_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type DateParts = { weekday: string; day: string; month: string; year: string };

export function dateParts(date: string): DateParts | null {
  const d = toDate(date);
  if (!d) return null;
  const parts = new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(d);
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { weekday: pick('weekday'), day: pick('day'), month: pick('month'), year: pick('year') };
}

/** "domingo 20 de diciembre" */
export function formatLongDate(date: string): string {
  const p = dateParts(date);
  return p ? `${p.weekday} ${p.day} de ${p.month}` : '';
}

/** "13:00" -> "13", "13:30" -> "13:30" */
export function formatClock(time: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return time;
  const h = String(Number(m[1]));
  return m[2] === '00' ? h : `${h}:${m[2]}`;
}

/** "13 a 18 hs" */
export function formatTimeRange(start: string, end: string): string {
  if (!start) return '';
  return end ? `${formatClock(start)} a ${formatClock(end)} hs` : `${formatClock(start)} hs`;
}

function compact(date: string, time: string, addDay = 0): string {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d + addDay, h, mi, 0));
  return t.toISOString().replace(/[-:]/g, '').slice(0, 15);
}

/** Link "Agendar" de Google Calendar, en hora de Buenos Aires. */
export function calendarUrl(s: EventSettings): string | null {
  if (!toDate(s.date) || !/^\d{1,2}:\d{2}/.test(s.startTime)) return null;
  const hasEnd = /^\d{1,2}:\d{2}/.test(s.endTime);
  const end = hasEnd ? s.endTime : s.startTime;
  const crosses = hasEnd && s.endTime <= s.startTime ? 1 : 0;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cumple de ${s.childName}`,
    dates: `${compact(s.date, s.startTime)}/${compact(s.date, end, crosses)}`,
    ctz: TZ,
    details: s.message,
    location: [s.venue.name, s.venue.address].filter(Boolean).join(', '),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
