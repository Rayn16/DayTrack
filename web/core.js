// The rules of the app, with no page and no storage in here, so test.mjs can run them in Node.
import { BOSSES, DOES, PATHS, RULES, SPOTS, STAT_ZONE, ZONES } from './data.js';

// ── Days ──
const p2 = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const noon = day => new Date(day + 'T12:00:00');
export const plus = (day, n) => { const d = noon(day); d.setDate(d.getDate() + n); return ymd(d); };
export const dow = day => noon(day).getDay();
export const between = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
export const mins = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const clock = min => `${p2(Math.floor(min / 60) % 24)}:${p2(min % 60)}`;
export const stamp = (day, min) => { const d = new Date(day + 'T00:00:00'); d.setMinutes(min); return d.getTime(); };

// ── What's saved ──
// The sync server treats a missing field as deleted, so every one of these is always kept and sent,
// also the ones this version has no screen for.
export const SHAPE = { tasks: [], savedSessions: [], calNotes: {}, completedDays: [], moods: {}, goals: [], lists: [], sleep: {}, player: {}, life: {} };
const PLAYER = { bank: [], bonus: [], walks: [], quits: [], skills: {}, claims: {}, journal: {}, bosses: {}, book: {}, tick: {}, bossCfg: {} };
const DAY = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{1,2}:\d{2}$/;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

// Data from storage, a backup file or another device: keep what has the right shape, leave out what doesn't.
// A field that's missing or broken is left out of the result, so the caller keeps its own copy.
export function clean(d) {
  const out = {}, fits = (v, like) => Array.isArray(like) ? Array.isArray(v) : isObj(v);
  if (!isObj(d)) return out;
  for (const k in SHAPE) if (fits(d[k], SHAPE[k])) out[k] = d[k];
  if (out.player) for (const k in PLAYER) if (k in out.player && !fits(out.player[k], PLAYER[k])) { out.player = { ...out.player }; delete out.player[k]; }
  if (out.tasks) out.tasks = out.tasks.map(cleanTask).filter(Boolean);
  if (out.completedDays) out.completedDays = out.completedDays.filter(x => DAY.test(x));
  return out;
}
// Only touches what's wrong, so a healthy task goes back to the server exactly as it came
function cleanTask(t) {
  if (!isObj(t) || t.id == null || !String(t.name ?? '').trim()) return null;
  const c = { ...t }, fix = (k, ok, v) => { if (!ok) c[k] = v; };
  fix('id', typeof t.id === 'string', String(t.id));
  fix('name', typeof t.name === 'string', String(t.name));
  fix('days', Array.isArray(t.days) && t.days.every(n => n >= 0 && n < 7), []);
  fix('done', Array.isArray(t.done), []);
  const done = [...new Set(c.done.filter(x => DAY.test(x)))];
  fix('done', done.length === c.done.length, done);
  if (t.date && !DAY.test(t.date)) c.date = null;
  if (t.reminder) {
    const r = typeof t.reminder === 'string' ? { type: 'time', time: t.reminder } : t.reminder;
    c.reminder = r.type === 'interval' ? (+r.h * 60 + +r.m >= 5 ? r : null) : TIME.test(r.time || '') ? r : null;
  }
  if (t.count && !(t.count.target > 0)) delete c.count;
  if (t.count && !isObj(t.counts)) c.counts = {};
  return c;
}

// ── Habits and to-dos ──
export const habits = D => D.tasks.filter(t => t.recurring);
export const todos = D => D.tasks.filter(t => !t.recurring);
export const isOn = (t, day) => !t.days.length || t.days.includes(dow(day));
export const did = (t, day) => t.done.includes(day);
export const amount = (t, day) => (t.counts && t.counts[day]) || 0;
export const share = (t, day) => did(t, day) ? 1 : t.count ? Math.min(1, amount(t, day) / t.count.target) : 0;
export const tickedAt = (D, t, day) => ((D.player.tick || {})[day] || {})[t.id] || 0;

export function tick(D, t, day, yes, now = Date.now()) {
  t.done = t.done.filter(d => d !== day);
  if (yes) t.done.push(day);
  if (t.count) {
    t.counts = { ...t.counts };
    if (yes) t.counts[day] = Math.max(amount(t, day), t.count.target); else delete t.counts[day];
  }
  const T = D.player.tick = D.player.tick || {};
  if (yes && day === ymd(new Date(now))) (T[day] = T[day] || {})[t.id] = now;
  else if (T[day]) delete T[day][t.id];
  settle(D, day);
}
export function setAmount(D, t, day, n, now = Date.now()) {
  n = Math.max(0, Math.round(n * 100) / 100 || 0);
  if (n >= t.count.target) { t.counts = { ...t.counts, [day]: n }; if (!did(t, day)) tick(D, t, day, true, now); return; }
  if (did(t, day)) tick(D, t, day, false, now);
  t.counts = { ...t.counts, [day]: n };
}
// A full day = every habit that was on that day is done. To-dos don't count: they come and go.
export function settle(D, day) {
  const L = habits(D).filter(t => isOn(t, day) && (t.createdAt || '') <= day);
  const full = L.length > 0 && L.every(t => did(t, day));
  if (full !== D.completedDays.includes(day)) D.completedDays = full ? [...D.completedDays, day] : D.completedDays.filter(d => d !== day);
}

export function newTask(o, now = new Date()) {
  return { id: Math.random().toString(36).slice(2, 10), name: '', notes: '', recurring: false, days: [], done: [], date: null, createdAt: ymd(now), reminder: null, ...o };
}

// ── XP and levels ──
// The total is worked out from what's saved, so undoing a tick takes its XP back.
export const levelOf = (xp, base = 50) => Math.floor((1 + Math.sqrt(1 + 4 * Math.max(0, xp) / base)) / 2);
export const xpAt = (L, base = 50) => base * L * (L - 1);
export const STAT_BASE = 25;
const TICK = 20;
// Ticks from before the redesign: counted habits gave more and most ticks earned a bonus. 1.6 keeps every level where it was.
const tickBefore = t => 1.6 * (TICK + (t.count ? Math.min(30, t.count.target / 2) : 0));

export function statsOf(t) {
  if (t.stats && t.stats.length) return Object.fromEntries(t.stats.map(k => [k, 1]));
  const out = {}, text = `${t.name} ${(t.count && t.count.unit) || ''}`;
  for (const [re, w] of RULES) if (re.test(text)) for (const k in w) out[k] = Math.max(out[k] || 0, w[k]);
  return Object.keys(out).length ? out : { discipline: 1 };
}
// The part of the body a habit lights up, and what the body does on its page
export function zoneOf(t) {
  const w = statsOf(t), top = Object.keys(w).reduce((a, b) => w[b] > w[a] ? b : a);
  return !(t.stats && t.stats.length) && (SPOTS.find(([re]) => re.test(t.name)) || [])[1] || STAT_ZONE[top];
}
export const moveOf = name => (DOES.find(([re]) => re.test(name)) || [])[1] || '';
// Places for the labels around the body: left or right, and a height from 0 to 1. Each one near its part, none on top of another.
// room: the share of the height one label takes.
export function around(zones, room = .23) {
  const all = zones.map((zone, i) => ({ zone, i, at: .385 + (ZONES[zone].spot[1] - 660) / 1385 })), sides = { l: [], r: [] };
  for (const p of all) { // a part's second label goes to the other side
    const s = ZONES[p.zone].side, o = s === 'l' ? 'r' : 'l', has = x => sides[x].filter(q => q.zone === p.zone).length;
    p.side = has(s) > has(o) ? o : s; sides[p.side].push(p);
  }
  for (const [a, b] of [['l', 'r'], ['r', 'l']]) while (sides[a].length > sides[b].length + 1) { const p = sides[a].pop(); p.side = b; sides[b].push(p); }
  for (const L of Object.values(sides)) {
    L.sort((a, b) => a.at - b.at || a.i - b.i);
    const step = Math.min(room, 1 / L.length);
    L.forEach((p, i) => { p.y = Math.max(0, p.at, i ? L[i - 1].y + step : 0); });
    for (let i = L.length; i--;) L[i].y = Math.min(L[i].y, (i === L.length - 1 ? 1 : L[i + 1].y) - step);
  }
  return all;
}
export const pathOf = t => PATHS.find(p => p.id === t.skill) || PATHS.find(p => p.re.test(t.name));

export function score(D, day = ymd(new Date())) {
  const P = D.player, v2 = P.v2 || '9999', st = {}, res = { xp: 0, today: 0, st };
  const put = (d, xp, sx) => { res.xp += xp; if (d === day) res.today += xp; for (const k in sx) st[k] = (st[k] || 0) + sx[k]; };
  const give = (d, xp, w) => { xp = Math.round(xp); if (d && xp > 0) put(d, xp, Object.fromEntries(Object.entries(w).map(([k, x]) => [k, Math.round(xp * x)]))); };
  for (const t of D.tasks) {
    const w = statsOf(t), old = tickBefore(t), tickXP = d => d < v2 ? old : TICK;
    t.done.forEach(d => give(d, tickXP(d), w));
    if (t.count) for (const d in t.counts || {}) if (!did(t, d)) give(d, tickXP(d) * share(t, d), w);
  }
  D.completedDays.forEach(d => give(d, 30, { discipline: 1 }));
  for (const p of PATHS) ((P.skills || {})[p.id]?.at || []).forEach((d, i) => give(d, 60 * (i + 1), p.st));
  for (const w of P.walks || []) give(w.d, w.m / 100 + (w.d < v2 ? 50 : 0), { endurance: 1, legs: .5 });
  // Earned in the old app: quests, daily rewards, combos. Kept as they were.
  for (const c of Object.values(P.claims || {})) give(c.d, c.xp, c.st || { discipline: 1 });
  for (const b of P.bonus || []) put(b.d, b.xp || 0, b.sx || {});
  for (const b of P.bank || []) put('', b.xp || 0, b.sx || {}); // from deleted habits: old XP, not today's
  for (const d in P.journal || {}) if (P.journal[d]) give(d, 10, { intellect: 1 });
  for (const q of P.quits || []) cleanDays(q, day).forEach(d => give(d, 15, { discipline: 1, vitality: .3 }));
  res.level = levelOf(res.xp);
  res.leveledToday = res.level > levelOf(res.xp - res.today);
  return res;
}
// Runs a change that takes something away and keeps the XP it had earned
export function keepXP(D, what, change, day = ymd(new Date())) {
  const before = score(D, day); change();
  const after = score(D, day), xp = before.xp - after.xp, sx = {};
  for (const k in before.st) if (before.st[k] !== (after.st[k] || 0)) sx[k] = before.st[k] - (after.st[k] || 0);
  if (xp > 0) D.player.bank = [...(D.player.bank || []), { d: day, xp, sx, what }];
}
export function removeTask(D, t, day = ymd(new Date())) {
  keepXP(D, t.name, () => { D.tasks = D.tasks.filter(x => x.id !== t.id); }, day);
  settle(D, day);
}
// Days without something, counted up to yesterday (a year back at most)
export function cleanDays(q, day = ymd(new Date())) {
  const slips = new Set(q.slips || []), out = [];
  for (let d = plus(day, -1), i = 0; d >= q.from && i < 366; d = plus(d, -1), i++) if (!slips.has(d)) out.push(d);
  return out;
}
export function cleanRun(q, day = ymd(new Date())) {
  const last = [...(q.slips || [])].sort().pop();
  return Math.max(0, between(last && last >= q.from ? last : q.from, day));
}

// ── The daily boss ──
export function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ h >>> 15, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export const bossHours = P => { const c = P.bossCfg || {}; return { on: c.on !== false, from: c.from || '12:00', to: c.to || '22:00' }; };
export function boss(P, day, now = Date.now()) {
  const c = bossHours(P), rec = (P.bosses || {})[day] || {};
  if (!c.on) return null;
  const r = rng(((P.bossCfg || {}).seed || '') + day), from = mins(c.from), to = Math.max(from + 31, mins(c.to)) - 30;
  const min = from + Math.floor(r() * (to - from)), [name, task, stat, hard] = BOSSES[Math.floor(r() * BOSSES.length)], elite = r() < .15;
  const at = stamp(day, min), until = at + (elite ? 20 : 30) * 6e4;
  if (at < ((P.bossCfg || {}).onAt || 0) && !rec.won) return null;
  return { day, name, elite, task: elite ? hard : task, stat, at, until, won: rec.won || 0, off: rec.off || 0,
    state: rec.won ? 'won' : now < at ? 'soon' : now < until ? 'on' : 'gone' };
}
export const bossXP = (b, level) => (80 + 5 * level) * (b.elite ? 2 : 1);
export function winBoss(D, b, now = Date.now()) {
  const P = D.player, xp = bossXP(b, score(D, b.day).level), k = { n: 0, first: b.day, ...(P.book || {})[b.name] };
  P.bosses = { ...P.bosses, [b.day]: { ...(P.bosses || {})[b.day], won: now, name: b.name } };
  P.bonus = [...(P.bonus || []), { d: b.day, xp, sx: { [b.stat]: xp, ...(b.stat === 'discipline' ? {} : { discipline: Math.round(xp * .3) }) }, what: 'Beat ' + b.name, k: 'dboss' }];
  k.n++; k.best = Math.min(k.best || Infinity, now - b.at); if (b.elite) k.el = (k.el || 0) + 1;
  P.book = { ...P.book, [b.name]: k };
  return xp;
}

// ── Prayer times (Umm al-Qura, as on the Saudi calendar) ──
export const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
export function prayers(day, lat, lon) {
  const rad = Math.PI / 180, sin = x => Math.sin(x * rad), cos = x => Math.cos(x * rad), tan = x => Math.tan(x * rad);
  const fix = (a, b) => (a % b + b) % b, [y, m, dd] = day.split('-').map(Number);
  const jd = Date.UTC(y, m - 1, dd) / 864e5 + 2440587.5 - lon / 360;
  const sun = t => {
    const n = jd + t - 2451545, g = fix(357.529 + .98560028 * n, 360), q = fix(280.459 + .98564736 * n, 360);
    const l = fix(q + 1.915 * sin(g) + .02 * sin(2 * g), 360), e = 23.439 - .00000036 * n;
    return { decl: Math.asin(sin(e) * sin(l)) / rad, eqt: q / 15 - fix(Math.atan2(cos(e) * sin(l), cos(l)) / rad / 15, 24) };
  };
  const mid = t => fix(12 - sun(t).eqt, 24);
  const at = (angle, t, before) => {
    const { decl } = sun(t), h = Math.acos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / rad / 15;
    return mid(t) + (before ? -h : h);
  };
  const shadow = t => at(-Math.atan(1 / (1 + tan(Math.abs(lat - sun(t).decl)))) / rad, t);
  const shift = -noon(day).getTimezoneOffset() / 60 - lon / 15, sunset = at(.833, 18 / 24);
  const hours = { Fajr: at(18.5, 5 / 24, true), Dhuhr: mid(.5), Asr: shadow(13 / 24), Maghrib: sunset, Isha: sunset + (isRamadan(day) ? 2 : 1.5) };
  return PRAYERS.map(name => ({ name, min: Math.round(fix(hours[name] + shift, 24) * 60) % 1440 }));
}
// From a prayer's time until 20 minutes later. The boss makes no noise then.
export function praying(ms, loc) {
  const d = new Date(ms), m = d.getHours() * 60 + d.getMinutes();
  return !!loc && prayers(ymd(d), loc.lat, loc.lon).some(p => m >= p.min && m < p.min + 20);
}
export function isRamadan(day) {
  try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z')) === '9'; } catch (e) { return false; }
}
export function nextPrayer(loc, now = new Date()) {
  const day = ymd(now), t = now.getHours() * 60 + now.getMinutes(), p = prayers(day, loc.lat, loc.lon).find(p => p.min > t);
  const q = p || prayers(plus(day, 1), loc.lat, loc.lon)[0];
  return { ...q, in: q.min - t + (p ? 0 : 1440) };
}

// ── Typed or spoken to-dos: "dentist thursday at 4", "pushups every day", "الأسنان الخميس الساعة 4" ──
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WD = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday|mon|tues?|thu(?:rs?)?|fri)', WDS = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)';
const MO = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const N = '(\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten)';
// Arabic words for when, turned into the English ones the rules below read
const AR = [[/[٠-٩]/g, c => c.charCodeAt(0) - 1632], [/ (?:بعد غد|بعد بكر[ةها])(?= )/g, ' day after tomorrow'], [/ (?:غدًا|غدا|بكر[ةها])(?= )/g, ' tomorrow'], [/ اليوم(?= )/g, ' today'], [/ الليل[ةه](?= )/g, ' tonight'],
  [/ (?:كل يوم(?! ال)|يومي[ًا]*)(?= )/g, ' every day'],
  ...[['[أا]حد', 'sunday'], ['[إاأ]ثنين', 'monday'], ['ثلاثاء?', 'tuesday'], ['[أا]ربعاء?', 'wednesday'], ['خميس', 'thursday'], ['جمع[ةه]', 'friday'], ['سبت', 'saturday']]
    .flatMap(([a, e]) => [[new RegExp(` كل (?:يوم )?(?:ال)?${a}(?= )`, 'g'), ' every ' + e], [new RegExp(` (?:يوم )?ال${a}(?= )`, 'g'), ' ' + e]]),
  ...[['الفجر', 'fajr'], ['الظهر', 'dhuhr'], ['العصر', 'asr'], ['المغرب', 'maghrib'], ['العشاء?', 'isha']].map(([a, e]) => [new RegExp(` بعد (?:صلا[ةه] )?${a}(?= )`, 'g'), ' after ' + e]),
  [/ الساع[ةه] (?=\d)/g, ' at '], [/(\d) ?(?:صباحًا|صباحا|الصبح|ص)(?= )/g, '$1 am'], [/(\d) ?(?:مساءً|مساء|العصر|المغرب|بالليل|م)(?= )/g, '$1 pm'], [/ (?:الصبح|صباحًا|صباحا)(?= )/g, ' morning'], [/ (?:المساء|مساءً|مساء)(?= )/g, ' evening']];

// pray: day → that day's prayer times, for "gym after asr"
export function parse(text, now = new Date(), pray = null) {
  let s = ' ' + String(text).toLowerCase().replace(/[,!?،؟]|\.(?!\d)(?!m)/g, ' ').replace(/\s+/g, ' ') + ' ';
  for (const [re, to] of AR) s = s.replace(re, to);
  let date = null, time = null, pm = null, days = null, every = null, m;
  const today = ymd(now), cut = re => { const x = s.match(re); if (x) s = s.replace(re, ' '); return x; }, idx = w => WEEK.indexOf(w.slice(0, 3));
  // How often
  if (m = cut(new RegExp(`\\severy\\s+(?:${N}\\s+)?(hours?|minutes?|mins?)(?=\\s)`))) {
    const n = NUM[m[1]] || +m[1] || 1, tot = m[2][0] === 'h' ? n * 60 : n;
    if (tot >= 5) { every = { h: Math.floor(tot / 60), m: tot % 60 }; days = []; }
  } else if (cut(/\s(?:every\s+day|everyday|daily|each\s+day)(?=\s)/)) days = [];
  else if (m = cut(/\severy\s+(morning|afternoon|evening|night)(?=\s)/)) { days = []; pm = m[1] !== 'morning'; }
  else if (cut(/\s(?:every\s+weekday|on\s+weekdays|weekdays)(?=\s)/)) days = [0, 1, 2, 3, 4]; // Sunday to Thursday
  else if (cut(/\s(?:every\s+weekend|on\s+weekends|weekends)(?=\s)/)) days = [5, 6];
  else if (m = cut(new RegExp(`\\severy\\s+${WDS}s?((?:\\s+(?:and\\s+|&\\s+)?(?:every\\s+)?${WDS}s?)*)(?=\\s)`))) days = [...new Set([m[1], ...(m[2].match(new RegExp(WDS, 'g')) || [])].map(idx))].sort();
  // Which day
  const inDays = n => plus(today, n);
  if (days) { /* repeats: no single day */ }
  else if (cut(/\s(?:the\s+)?day after tomorrow(?=\s)/)) date = inDays(2);
  else if (cut(/\s(?:tomorrow|tmrw|tmr)(?=\s)/)) date = inDays(1);
  else if (m = cut(/\s(today|tonight)(?=\s)/)) { date = today; if (m[1] === 'tonight') pm = true; }
  else if (m = cut(new RegExp(`\\sin\\s+${N}\\s+(days?|weeks?)(?=\\s)`))) date = inDays((NUM[m[1]] || +m[1]) * (m[2][0] === 'w' ? 7 : 1));
  else if (cut(/\snext week(?=\s)/)) date = inDays(7);
  else if ((m = cut(new RegExp(`\\s(next|this|on)\\s+${WDS}(?=\\s)`))) || (m = cut(new RegExp(`(\\s)${WD}(?=\\s)`)))) {
    let k = (idx(m[2]) - now.getDay() + 7) % 7; if (!k && m[1] !== 'this') k = 7; date = inDays(k);
  } else if ((m = cut(new RegExp(`\\s(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MO}(?=\\s)`))) || (m = cut(new RegExp(`\\s(?:on\\s+)?${MO}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?=\\s)`)))) {
    const first = /\d/.test(m[1]), n = +(first ? m[1] : m[2]), mo = MONTH.indexOf((first ? m[2] : m[1]).slice(0, 3)), d = new Date(now.getFullYear(), mo, n, 12);
    if (ymd(d) < today) d.setFullYear(d.getFullYear() + 1); date = ymd(d);
  } else if (m = cut(/\son\s+the\s+(\d{1,2})(?:st|nd|rd|th)(?=\s)/)) {
    const d = new Date(now.getFullYear(), now.getMonth(), +m[1], 12); if (ymd(d) < today) d.setMonth(d.getMonth() + 1); date = ymd(d);
  }
  // What time
  if (m = cut(/\s(?:in the |this )?(morning|afternoon|evening|night)(?=\s)/)) pm = m[1] !== 'morning';
  let h = null, mi = 0, sure = false;
  if (pray && (m = cut(/\s(?:right\s+)?after\s+(fajr|dhuhr|zuhr|asr|maghrib|isha)(?:\s+prayer)?(?=\s)/))) {
    const p = pray(date || today).find(p => p.name.toLowerCase() === m[1].replace('zuhr', 'dhuhr')), x = (p.min + 20) % 1440; // twenty minutes for the prayer itself
    h = Math.floor(x / 60); mi = x % 60; sure = true;
  } else if (m = cut(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=\s)/)) { h = +m[1] % 12; mi = +(m[2] || 0); pm = m[3][0] === 'p'; }
  else if (m = cut(/\s(?:at\s+)?(\d{1,2}):(\d{2})(?=\s)/)) { h = +m[1]; mi = +m[2]; sure = h > 12 || m[1][0] === '0'; }
  else if (m = cut(/\sat\s+(\d{1,2})(?:\s+o'?clock)?(?=\s)/)) h = +m[1];
  else if (cut(/\s(?:at\s+)?(?:noon|midday)(?=\s)/)) { h = 12; sure = true; }
  if (h !== null && h < 24 && mi < 60) {
    const passed = x => (!date || date === today) && !days && x * 60 + mi <= now.getHours() * 60 + now.getMinutes();
    if (pm && h < 12) h += 12;
    else if (pm === null && !sure && h < 12 && (h && h < 7 || passed(h) && !passed(h + 12))) h += 12; // "at 3" is the afternoon, "at 8" the next 8 o'clock
    if (!date && !days) date = passed(h) ? inDays(1) : today;
    time = `${p2(h)}:${p2(mi)}`;
  }
  let name = s.replace(/^\s*(?:remind me to|remind me|i need to|i have to|i've got to|i gotta|add a task to|add a task|add|ذكرني(?: أن| ان)?)\s+/, ' ').replace(/\s+(?:at|on|by|for|in|the|every|في|يوم|الساعة)\s*$/, ' ').replace(/\s+/g, ' ').trim();
  const words = String(text).split(/\s+/);
  name = name.split(' ').map(w => words.find(o => o.toLowerCase().replace(/[,!?،؟.]$/, '') === w)?.replace(/[,!?،؟.]$/, '') || w).join(' '); // keep "Sara" a capital
  if (!name) name = String(text).trim();
  return { name: name.slice(0, 1).toUpperCase() + name.slice(1, 80), date, time, days, every };
}

// ── The reminder plan ──
// Everything that should ring in the next month, worked out here and handed to the phone, which rings it by itself with no PC
// and no internet. items: key → {title, body, task?}; at: [[ms, key], …] in order.
export function plan(D, { quiet = {}, prayer = {}, habits: ring = true, evening = '21:00', t = s => s, time = x => x } = {}, now = Date.now(), days = 30) {
  const items = {}, at = [], day0 = ymd(new Date(now)), wake = mins(quiet.to || '07:00'), sleep = mins(quiet.from || '23:00'), end = sleep > wake ? sleep : 1440;
  const put = (day, min, key) => { const ms = stamp(day, min); if (ms > now) at.push([ms, key]); };
  const all = Array.from({ length: days }, (_, i) => plus(day0, i));
  if (ring) for (const x of D.tasks) {
    const r = x.reminder;
    if (!r || (!x.recurring && x.done.length)) continue;
    const early = +r.before || 0, say = x.recurring ? t('Still open today') : !early ? t('It\'s time') : early > mins(r.time) ? t('Tomorrow at {0}', time(r.time)) : t('Today at {0}', time(r.time));
    items[x.id] = { title: x.name, body: say, task: true, once: !x.recurring };
    for (const day of all) {
      if (did(x, day) || (x.recurring ? !isOn(x, day) : x.date && x.date !== day)) continue;
      if (r.type === 'interval') { const step = +r.h * 60 + +r.m; for (let m = wake; m < end; m += step) put(day, m, x.id); }
      else put(day, mins(r.time) - (x.recurring ? 0 : early), x.id);
    }
  }
  // One look at the habits in the evening. The phone fills in which ones are still open, or stays quiet when none are.
  if (evening && habits(D).length) { items.open = { title: t('Still open today'), body: '', open: true }; all.forEach(day => put(day, mins(evening), 'open')); }
  if (prayer.remind && prayer.loc) for (const day of all) for (const p of prayers(day, prayer.loc.lat, prayer.loc.lon)) {
    items['p' + p.name] = { title: t(p.name), body: t('Time to pray'), prayer: true }; put(day, p.min, 'p' + p.name);
  }
  at.sort((a, b) => a[0] - b[0]);
  if (at.length) { items.last = { title: 'DayTrack', body: t('Open DayTrack once so your reminders keep coming') }; at.push([stamp(plus(day0, days), mins('19:00')), 'last']); }
  return { items, at };
}

// ── Walks ──
// A route is [[lat, lon, altitude or null, seconds since the start], …]
export function meters(a, b) {
  const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
  return 12742e3 * Math.asin(Math.sqrt(h));
}
// Metres, moving seconds, metres climbed and seconds for each full km. Standing still and GPS jumps don't count.
export function walkSums(route) {
  let m = 0, mov = 0, climb = 0, low = null, from = 0;
  const sp = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], d = meters(a, b), dt = b[3] - a[3], v = dt > 0 ? d / dt : 0;
    if (dt < 60 && v > .4 && v < 7) {
      for (let k = sp.length + 1; m + d >= k * 1000; k++) { const at = mov + dt * (k * 1000 - m) / d; sp.push(Math.round(at - from)); from = at; }
      m += d; mov += dt;
    }
    if (b[2] !== null) { if (low === null || b[2] < low - 3) low = b[2]; else if (b[2] > low + 3) { climb += b[2] - low; low = b[2]; } } // 3 m of slack for GPS noise
  }
  return { m: Math.round(m), mov: Math.round(mov), climb: Math.round(climb), sp, fk: sp.length ? Math.min(...sp) : 0 };
}
