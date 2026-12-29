// English is the source text. In Arabic, T looks the sentence up in ar.js; npm test checks that every sentence is in there.
import { mins, noon, plus, ymd } from './core.js';

export const isAr = () => globalThis.localStorage?.getItem('dt_lang') === 'ar';
const AR = isAr() ? (await import('./ar.js')).default : {}; // a new language reloads the page
export const T = (s, ...v) => (AR[s] || s).replace(/\{(\d)\}/g, (_, i) => v[i]);

export const num = n => n.toLocaleString('en-US');
export const dateText = (day, o) => new Intl.DateTimeFormat(isAr() ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', o).format(noon(day));
// Minutes after midnight, or "HH:MM", as 3:29 PM. bare: 3:29, for the finish line
export function clockText(t, bare) {
  const m = typeof t === 'string' ? mins(t) : t, h = Math.floor(m / 60) % 24, s = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`;
  return bare ? s : `${s} ${T(h < 12 ? 'AM' : 'PM')}`;
}
export const hourText = t => clockText(t).replace(':00', '');
export const timeOf = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
export const spanText = m => m < 60 ? T('{0} min', m) : m % 60 ? T('{0} h {1} min', Math.floor(m / 60), m % 60) : T('{0} h', m / 60);
export const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function dayText(day) {
  const today = ymd(new Date());
  if (day === today) return T('Today');
  if (day === plus(today, 1)) return T('Tomorrow');
  if (day === plus(today, -1)) return T('Yesterday');
  if (day > today && day < plus(today, 7)) return dateText(day, { weekday: 'long' });
  return dateText(day, { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) });
}
