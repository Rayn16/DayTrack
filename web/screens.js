// What every screen looks like. Each function returns the HTML of a page; app.js puts it on screen and handles the taps.
import { D, N, EXE, link, pcUrl, place, read } from './store.js';
import { STAT_BASE, amount, around, boss, bossHours, bossXP, cleanRun, did, dow, isOn, habits, levelOf, moveOf, nextPrayer, parse, pathOf, plus, prayers, score, share, statsOf, tickedAt, todos, walkSums, xpAt, ymd, zoneOf } from './core.js';
import { BODY_STATS, CITIES, PATHS, STATS, STAT_ZONE, ZONES } from './data.js';
import { T, isAr, clockText, dateText, dayText, hourText, mmss, num, spanText, timeOf } from './i18n.js';
import * as gwen from './gwen.js';
import * as walk from './walk.js';

// ── HTML ──
// Values are escaped unless they came from h itself, so a habit's name can never become markup
class Html { constructor(s) { this.s = s; } }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const put = v => v instanceof Html ? v.s : Array.isArray(v) ? v.map(put).join('') : v === null || v === undefined || v === false || v === true ? '' : esc(v);
const h = (parts, ...v) => new Html(parts.reduce((out, p, i) => out + put(v[i - 1]) + p));
export const list = a => a.join(isAr() ? '، ' : ', ');
const yn = v => v ? 'true' : 'false', range = n => Array.from({ length: n }, (_, i) => i), today = () => ymd(new Date());

const svg = (d, s = 24, w = 2) => h`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}">${new Html(d)}</svg>`;
const ICON = {
  back: svg('<path d="M15 5l-7 7 7 7"/>', 22, 2.4), check: svg('<path d="M4 12.5l5.5 5.5L20 6.5"/>', 22, 3),
  settings: svg('<path d="M3 7h10M19 7h2M3 17h2M11 17h10"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22"/>'), send: svg('<path d="M12 20V5M5.5 11.5L12 5l6.5 6.5"/>'), stop: svg('<rect x="6" y="6" width="12" height="12" fill="currentColor"/>'),
};

const screen = matchMedia('(min-width: 900px)');
export const still = matchMedia('(prefers-reduced-motion: reduce)'); // the device's own switch
export const wide = () => screen.matches;
// What the page itself remembers: the open prayer row, the day picked on a habit, the text being typed …
export const ui = { pray: false, day: '', entry: '', typed: '', draft: '', update: 0, build: 0, pc: null };

// stage: what stands next to the words: the body, on phones only on the pages that are about it, on a computer always
function page(name, { title, sub, side, back, tab, stage }, body) {
  const at = t => tab === t && h` aria-current="page"`, big = wide(), tabs = ['today', 'level', 'gwen', ...(big ? ['settings'] : [])];
  const nav = (big || tab) && h`<nav aria-label="${T('Screens')}" data-k="nav" style="--n: ${tabs.length}; --at: ${tabs.indexOf(tab || (back && !back[0] ? 'today' : 'level'))}"><a href="#/"${at('today')}>${T('Today')}</a><a href="#/level"${at('level')}>${T('Level {0}', score(D).level)}</a><a href="#/gwen"${at('gwen')}>Gwen</a>${big && h`<a href="#/settings"${at('settings')}>${T('Settings')}</a>`}<i></i></nav>`;
  return h`${big && nav}${big && (stage || (name === 'level' || back && back[0] === 'level' ? levelStage() : todayStage()))}<div class="page ${name}" data-k="${location.hash}">
<header class="top">${back && !tab && h`<a class="back" href="#/${back[0]}" data-do="back">${ICON.back}${back[1]}</a>`}<div class="title"><h1>${title}</h1>${sub && h`<p>${sub}</p>`}</div>${side}</header>
${!big && stage}
<main class="${name}" tabindex="-1">${body}</main></div>${!big && nav}`;
}

// ── The body ──
// scene: what figure.js shows on it. tall: the pixels its labels need above each other, so a long list gets a taller stage
const stage = (scene, inner, tall = 0) => h`<div class="stage" data-k="${scene.page}" data-scene="${JSON.stringify(scene)}"${tall > 0 && h` style="--tall: ${tall}"`}><svg class="wires" data-own aria-hidden="true"></svg>${inner}</div>`;
const tallest = (spots, row) => row * Math.max(...['l', 'r'].map(s => spots.filter(p => p.side === s).length));
// How much of each part is done today: the parts of two habits need both
function litToday(day) {
  const parts = {};
  for (const t of habits(D)) if (isOn(t, day) || did(t, day)) (parts[zoneOf(t)] = parts[zoneOf(t)] || []).push(share(t, day));
  return Object.fromEntries(Object.entries(parts).map(([z, a]) => [z, +(a.reduce((x, y) => x + y) / a.length).toFixed(3)]));
}
const countText = (t, n) => t.count.target > 999 ? n ? num(n) : '' : `${num(n)}/${num(t.count.target)}`;
const doneAt = (t, day, bare) => { const at = tickedAt(D, t, day); return at ? clockText(timeOf(at), bare) : ''; };
// The days before today, then today's own block
const strip = (t, day, days) => h`<span class="strip" role="img" aria-label="${T('{0} of the last {1} days', range(days).filter(k => did(t, plus(day, k - days))).length, days)}">${range(days).map(k => { const d = plus(day, k - days); return h`<i class="${did(t, d) ? 'y' : isOn(t, d) ? '' : 'off'}"></i>`; })}<i class="now" style="--part: ${share(t, day)}"></i></span>`;
const tickText = (t, day) => did(t, day) ? doneAt(t, day) ? T('{0}, done at {1}', t.name, doneAt(t, day)) : T('{0}, done', t.name) : T('{0}, not done yet', t.name);
const tickAttrs = (t, day) => h`data-do="tick" data-id="${t.id}" data-v="${day}" aria-pressed="${yn(did(t, day))}"`;
function label(t, day, p, days) {
  const small = did(t, day) ? doneAt(t, day, true) || T('Done') : !isOn(t, day) ? T('Rest') : t.count ? countText(t, amount(t, day)) : '', href = '#/habit/' + encodeURIComponent(t.id);
  return h`<div class="tag ${p.side}${did(t, day) && ' on'}" style="--y: ${p.y.toFixed(3)}; --i: ${p.i}" data-k="${t.id}" data-spot="${p.zone}" data-side="${p.side}"><button ${tickAttrs(t, day)} data-hold="${href}" aria-label="${tickText(t, day)}"><b>${t.name}</b>${strip(t, day, days)}<small>${small}</small></button><a class="open" href="${href}">${T('Open')}<span class="sr"> ${t.name}</span></a></div>`;
}
function todayStage() {
  const day = today(), L = habits(D), on = L.filter(t => isOn(t, day)), full = on.length > 0 && on.every(t => did(t, day)), spots = around(L.map(zoneOf)), sum = on.reduce((n, t) => n + share(t, day), 0);
  return stage({ page: 'today', day, lit: litToday(day), ring: [on.length ? +(sum / on.length).toFixed(4) : 0, on.length || 1], all: full }, h`<p class="sr">${T('Your body. A part lights up when its habit is done.')}</p>${L.map((t, i) => label(t, day, spots[i], wide() ? 28 : 7))}`, tallest(spots, L.some(t => t.name.length > 12) ? 84 : 62)); // a long name takes two lines
}
const levels = s => Object.fromEntries(STATS.map(([k]) => [k, levelOf(s.st[k] || 0, STAT_BASE)]));
function levelStage() {
  const s = score(D), lv = levels(s), body = STATS.slice(0, BODY_STATS), mind = STATS.slice(BODY_STATS), top = Math.max(5, ...body.map(([k]) => lv[k])), spots = around(body.map(([k]) => STAT_ZONE[k])), from = xpAt(s.level);
  return stage({ page: 'level', stats: [...body.map(([k]) => lv[k]), mind.reduce((n, [k]) => n + lv[k], 0) / mind.length].map(v => +Math.max(.12, Math.min(1, v / top) ** 2).toFixed(2)), // the head: everything that isn't a muscle
    ring: [+((s.xp - from) / (xpAt(s.level + 1) - from)).toFixed(4), 1] }, body.map(([k, name], i) => h`<div class="tag stat ${spots[i].side}" style="--y: ${spots[i].y.toFixed(3)}; --i: ${i}" data-k="${k}" data-spot="${spots[i].zone}" data-side="${spots[i].side}"><b>${T(name)}</b> <em>${roll(lv[k])}</em></div>`), tallest(spots, 62));
}
// A number that rolls to its new value (roll() in app.js)
const roll = v => h`<span class="roll" data-own data-n="${v}">${v}</span>`;
// One habit as a row, where there is no body: in the chat and in the list
const habitRow = (t, day) => h`<div class="todo" data-k="${t.id}"><button class="box" ${tickAttrs(t, day)} aria-label="${tickText(t, day)}"><i>${ICON.check}</i></button><a href="#/habit/${encodeURIComponent(t.id)}">${t.name}</a>${strip(t, day, 7)}<span>${did(t, day) ? doneAt(t, day, true) : !isOn(t, day) ? T('Rest') : t.count ? countText(t, amount(t, day)) : ''}</span></div>`;

// ── To-dos ──
const entry = day => { const t = ui.entry && habits(D).find(t => t.id === ui.entry); return t && t.count && h`<form class="entry" data-k="entry" data-send="amount" data-id="${t.id}"><label><b>${t.name}</b><input name="n" type="number" inputmode="decimal" min="0" step="any" value="${amount(t, day) || ''}" placeholder="0"></label><span>/ ${num(t.count.target)} ${t.count.unit || ''}</span><button class="btn main">${T('Save')}</button><button class="btn" type="button" data-do="all" data-id="${t.id}">${T('All done')}</button></form>`; };
function when(t, day, headed) {
  const time = t.reminder && t.reminder.type === 'time' ? clockText(t.reminder.time) : '';
  return headed && !(t.date < day) ? time : !t.date || t.date === day ? time || (t.date ? T('Today') : '') : list([dayText(t.date), time].filter(Boolean));
}
const todoRow = (t, day, headed) => h`<div class="todo" data-k="${t.id}"><button class="box" data-do="tick" data-id="${t.id}" data-v="${day}" aria-pressed="${yn(t.done.length)}" aria-label="${t.name}"><i>${ICON.check}</i></button><a href="#/todo/${encodeURIComponent(t.id)}"><span>${t.name}</span></a><span${t.date && t.date < day && !t.done.length && h` class="late"`}>${when(t, day, headed)}</span></div>`;
// Late ones first, then today by time, then the ones with no day, then what's coming
function openTodos(day) {
  const key = t => (!t.date ? day + '~' : t.date < day ? '0' + t.date : t.date + ' ') + (t.reminder && t.reminder.time || '99');
  return todos(D).filter(t => !t.done.length || t.done.includes(day)).sort((a, b) => key(a) < key(b) ? -1 : 1);
}

function prayRow(here, now) {
  const next = nextPrayer(here, now).name;
  return h`<div class="prayers" data-k="prayers">${prayers(ymd(now), here.lat, here.lon).map(p => h`<span${p.name === next && h` class="next"`}>${T(p.name)}<b>${clockText(p.min, true)}</b></span>`)}</div>`;
}
function prayHead(here, now) {
  if (!here) return h`<a class="pray" href="#/settings"><b>${T('Prayer times')}</b><small>${T('Pick your city')}</small></a>`;
  const p = nextPrayer(here, now);
  if (wide()) return h`<p class="pray"><b>${T(p.name)} ${clockText(p.min)}</b><small>${T('in {0}', spanText(p.in))}</small></p>`; // there the row of all five always shows
  return h`<button class="pray" data-do="pray" aria-expanded="${yn(ui.pray)}"><b>${T(p.name)} ${clockText(p.min)}</b><small>${T('in {0}', spanText(p.in))}</small></button>`;
}

export const pray = day => { const p = place(); return prayers(day, p.lat, p.lon); };
const dayList = days => !days.length ? T('every day') : days.join() === '0,1,2,3,4' ? T('Sunday to Thursday') : list(days.map(d => dateText(plus('2026-01-04', d), { weekday: 'long' })));
// How DayTrack read what's being typed, before it's added
function reading() {
  const p = parse(ui.typed, new Date(), place() && pray), time = p.time && clockText(p.time);
  const text = p.days ? [dayList(p.days), p.every ? T('every {0}', spanText(p.every.h * 60 + p.every.m)) : time] : [p.date && dayText(p.date), time];
  return h`<div class="read" data-k="read"><p aria-live="polite"><b>${p.name}</b> ${list(text.filter(Boolean))}</p>${!p.days && h`<button type="button" data-do="addHabit">${T('Make it a habit')}</button>`}<button class="main">${p.days ? T('Add habit') : T('Add')}</button></div>`;
}

export function todayPage() {
  const now = new Date(), day = ymd(now), big = wide(), L = habits(D), on = L.filter(t => isOn(t, day)), s = score(D, day), here = place();
  const last = Math.max(0, ...on.map(t => tickedAt(D, t, day))), full = on.length && on.every(t => did(t, day));
  const line = [full ? last ? on.length > 1 ? T('All {0} done at {1}', on.length, clockText(timeOf(last))) : T('Done at {0}', clockText(timeOf(last))) : T('All done') : dateText(day, { day: 'numeric', month: 'long' }), s.leveledToday && T('level {0} reached', s.level)];
  const b = boss(D.player, day), todo = openTodos(day), groups = new Map();
  if (big) for (const t of todo) { const d = t.date > day ? t.date : day; groups.set(d, [...(groups.get(d) || []), t]); }
  return page('today', { tab: 'today', title: dateText(day, { weekday: 'long' }), sub: list(line.filter(Boolean)), side: prayHead(here, now), stage: todayStage() }, h`
${here && (big || ui.pray) && prayRow(here, now)}
${entry(day)}
${b && b.state === 'on' && !b.off && h`<a class="fight" href="#/boss" data-k="fight"><span>${T(b.name)}<small>${T(b.task)}</small></span><b data-until="${b.until}">${mmss(b.until - now)}</b></a>`}
<section class="todos" aria-label="${T('To-dos')}">${!L.length && h`<p class="empty">${T('No habits yet. Type one below, like "pushups every day", and it lights up its part of the body.')}</p>`}${L.length > 0 && !big && !localStorage.getItem('dt_held') && h`<p class="hint">${T('Tap a habit to tick it. Hold it to open it.')}</p>`}
${motion() === 'auto' && still.matches && h`<div class="note yn" data-k="motion"><span>${T('Animations are off on this device. Show them in DayTrack?')}</span><button data-do="motion" data-v="on">${T('Yes')}</button><button data-do="motion" data-v="less">${T('No')}</button></div>`}
${N && !N.notifOn() && h`<button class="note" data-do="askNotif">${T('Android is blocking DayTrack\'s alerts.')} <b>${T('Turn on')}</b></button>`}${ui.update > ui.build && h`<button class="note" data-do="update">${T('A new DayTrack is ready.')} <b>${T('Update')}</b></button>`}
<div class="list">${big ? [...groups].map(([d, list]) => h`<div data-k="${d}"><h2>${dayText(d)}</h2>${list.map(t => todoRow(t, day, true))}</div>`) : todo.map(t => todoRow(t, day))}</div>
<form class="add" data-k="add" data-send="add"><label class="field"><span class="sr">${T('Add a to-do or a habit')}</span><input name="text" data-type="typed" placeholder="${T('Add: dentist Thursday at 4')}" autocomplete="off" enterkeyhint="done" maxlength="200"></label>${ui.typed.trim() ? reading() : big && L.length > 1 && h`<p class="hint">${T('Keys 1 to {0} tick a habit', Math.min(9, L.length))}</p>`}</form></section>`);
}

// ── Rows for settings ──
const fold = (label, value, body, cls = '') => h`<details class="row ${cls}" name="rows" data-k="${label}"><summary><span>${label}</span><span class="v">${value}</span></summary><div class="in">${body}</div></details>`;
const go = (label, value, href) => h`<a class="row" href="${href}"><span>${label}</span><span class="v">${value}</span></a>`;
const tap = (label, value, name) => h`<button class="row" data-do="${name}"><span>${label}</span><span class="v">${value}</span></button>`;
const flip = (label, on, name, id) => h`<button class="row" role="switch" aria-checked="${yn(on)}" data-do="${name}"${id && h` data-id="${id}"`}><span>${label}</span><i class="switch"></i></button>`;
const pick = (label, name, value, options, id) => h`<label class="row"><span>${label}</span><select data-on="${name}" data-v="${value}"${id && h` data-id="${id}"`}>${options.map(([v, text]) => h`<option value="${v}"${String(v) === String(value) && h` selected`}>${text}</option>`)}</select></label>`;
const input = (label, name, value, type = 'text', more = '') => h`<label class="row"><span>${label}</span><input type="${type}" data-on="${name}" value="${value}"${more}></label>`;
const group = (title, body, note) => h`<section data-k="${title}"><h2>${title}</h2>${note && h`<p class="hint">${note}</p>`}${body}</section>`;

// ── One habit ──
const EVERY = [30, 60, 90, 120, 180, 240, 360, 480];
const remindText = r => !r ? T('Off') : r.type === 'interval' ? T('Every {0}', spanText(r.h * 60 + +r.m)) : clockText(r.time);
const statNames = t => Object.keys(statsOf(t)).sort((a, b) => statsOf(t)[b] - statsOf(t)[a]).map(k => T(STATS.find(s => s[0] === k)[1]));
const nextStep = p => p.steps[((D.player.skills || {})[p.id]?.at || []).length];

export function habitPage(t) {
  const day = today(), i = habits(D).indexOf(t), week = plus(day, -dow(day)), wd = range(7).map(k => plus(week, k)), r = t.reminder, path = pathOf(t), next = path && nextStep(path), picked = ui.day, n = amount(t, picked), w = statsOf(t), zone = zoneOf(t), done = did(t, day), part = share(t, day), first = [t.createdAt || day, ...t.done].sort()[0];
  return page('habit', { back: ['', T('Today')], title: t.name, sub: T('{0} of the last {1} days', range(28).filter(k => did(t, plus(day, k - 28))).length, 28),
    stage: stage({ page: 'habit' + t.id, focus: zone, side: around(habits(D).map(zoneOf))[i].side, move: moveOf(t.name), lit: { [zone]: part }, ring: [part, 1] }, '') }, h`
<button class="did" ${tickAttrs(t, day)} data-k="did" style="--part: ${part}"><b>${done ? doneAt(t, day) ? T('Done at {0}', doneAt(t, day)) : T('Done') : T('Mark it done')}</b>${t.count && h`<span>${num(amount(t, day))} / ${num(t.count.target)} ${t.count.unit || ''}</span>`}</button>${entry(day)}
<section class="weeks" aria-label="${T('Week by week')}"><div class="w names" aria-hidden="true"><span></span>${wd.map(d => h`<span>${dateText(d, { weekday: 'narrow' })}</span>`)}</div>
${range(12).filter(k => k < 4 || plus(week, 6 - 7 * k) >= first).map(k => { const from = plus(week, -7 * k), ds = range(7).map(x => plus(from, x)); return h`<div class="w" style="--i: ${k}"><span>${dateText(from, { day: 'numeric', month: 'short' })}</span>${ds.map(d => h`<button data-do="pickDay" data-v="${d}" aria-pressed="${yn(did(t, d))}" aria-label="${dayText(d)}"${d > day && h` disabled`} class="${d === picked ? 'picked' : d === day ? 'now' : isOn(t, d) ? '' : 'off'}"><i></i></button>`)}<b>${ds.filter(d => did(t, d)).length}</b></div>`; })}
${picked && h`<div class="picked-day" data-k="${picked}"><span>${dayText(picked)}${t.count && n > 0 && h`: ${num(n)} ${t.count.unit || ''}`}</span><button class="btn" data-do="tick" data-id="${t.id}" data-v="${picked}">${did(t, picked) ? T('Take the tick off') : T('Mark it done')}</button></div>`}</section>
<section class="rows">
${fold(T('Name'), t.name, h`<label class="field"><span class="sr">${T('Name')}</span><input data-on="name" data-id="${t.id}" value="${t.name}" maxlength="80" autocomplete="off"></label>`)}
<div class="row days"><span>${T('Days')}</span><span>${wd.map((d, k) => h`<button data-do="day" data-id="${t.id}" data-v="${k}" aria-pressed="${yn(isOn(t, d))}" aria-label="${dateText(d, { weekday: 'long' })}"><i>${dateText(d, { weekday: 'narrow' })}</i></button>`)}</span></div>
${fold(T('Remind me'), remindText(r), h`${pick(T('When'), 'remind', r ? r.type : '', [['', T('Off')], ['time', T('At a time')], ['interval', T('Every few hours')]], t.id)}${r && r.type === 'time' && input(T('Time'), 'remindAt', r.time, 'time', h` data-id="${t.id}"`)}${r && r.type === 'interval' && pick(T('How often'), 'remindEvery', r.h * 60 + +r.m, [...new Set([...EVERY, r.h * 60 + +r.m])].sort((a, b) => a - b).map(m => [m, spanText(m)]), t.id)}`)}
${fold(T('Goal'), t.count ? `${num(t.count.target)} ${t.count.unit || ''}` : T('Just done'), h`${input(T('How many'), 'target', t.count ? t.count.target : '', 'number', h` data-id="${t.id}" min="0" step="any" inputmode="decimal" placeholder="${T('none')}"`)}${t.count && input(T('Of what'), 'unit', t.count.unit || '', 'text', h` data-id="${t.id}" maxlength="20" placeholder="${T('pages')}"`)}${N && flip(T('Count my steps'), t.steps, 'steps', t.id)}`)}
${fold(T('Trains'), list(statNames(t)), h`<p class="hint">${t.stats && t.stats.length ? T('You picked these.') : T('Read from the name. Tap to pick your own, up to 3.')}</p><div class="chips">${STATS.map(([k, name]) => h`<button data-do="stat" data-id="${t.id}" data-v="${k}" aria-pressed="${yn(k in w)}">${T(name)}</button>`)}</div>`)}
${path && go(T('Next step'), next ? T(next[0]) : T('Path finished'), '#/path/' + path.id)}
${habits(D).length > 1 && h`<div class="row"><span>${T('Number {0}', i + 1)}</span><span class="two"><button data-do="move" data-id="${t.id}" data-v="-1"${!i && h` disabled`}>${T('Up')}</button><button data-do="move" data-id="${t.id}" data-v="1"${i === habits(D).length - 1 && h` disabled`}>${T('Down')}</button></span></div>`}
${fold(T('Delete habit'), '', h`<p class="hint">${T('Its days go too. The XP it earned stays.')}</p><button class="btn warn" data-do="remove" data-id="${t.id}">${T('Delete {0}', t.name)}</button>`, 'warn')}
</section>`);
}

const BEFORE = [0, 10, 30, 60, 1440];
export function todoPage(t) {
  const r = t.reminder, before = r && +r.before || 0;
  return page('edit', { back: ['', T('Today')], title: t.name }, h`<section class="rows">
${input(T('Name'), 'name', t.name, 'text', h` data-id="${t.id}" maxlength="80" autocomplete="off"`)}
${input(T('Day'), 'date', t.date || '', 'date', h` data-id="${t.id}"`)}
${input(T('Time'), 'remindAt', r && r.type === 'time' ? r.time : '', 'time', h` data-id="${t.id}"`)}
${r && r.type === 'time' && pick(T('Remind me'), 'before', before, [...new Set([...BEFORE, before])].sort((a, b) => a - b).map(m => [m, !m ? T('At that time') : m === 1440 ? T('The day before') : T('{0} before', spanText(m))]), t.id)}
<label class="notes"><span>${T('Notes')}</span><textarea data-on="notes" data-id="${t.id}" rows="4">${t.notes || ''}</textarea></label>
<button class="row" data-do="toHabit" data-id="${t.id}"><span>${T('Make it a habit')}</span><span class="v">${T('every day')}</span></button>
<button class="row warn" data-do="remove" data-id="${t.id}"><span>${T('Delete')}</span></button></section>`);
}

// ── Level ──
const follows = k => k && (k.on ?? (k.at || []).length > 0); // a path you've started shows until you hide it
const steps = p => { const n = ((D.player.skills || {})[p.id]?.at || []).length; return h`<span class="steps" role="img" aria-label="${T('{0} of {1} steps learned', n, p.steps.length)}">${p.steps.map((_, i) => h`<i class="${i < n ? 'yes' : i === n ? 'next' : ''}"></i>`)}</span>`; };
const walkRow = w => h`<a class="walk-row" href="#/walk/${w.id}"><span>${dayText(w.d)}</span><b>${(w.m / 1000).toFixed(2)} ${T('km')}</b><span class="v">${w.mov && w.m >= 50 ? `${mmss(w.mov / w.m * 1e6)} /${T('km')}` : ''}</span></a>`;
const fastest = ms => mmss(ms).padStart(4, '0');

export function levelPage() {
  const day = today(), s = score(D, day), P = D.player, lv = levels(s);
  const body = STATS.slice(0, BODY_STATS), mind = STATS.slice(BODY_STATS).sort((a, b) => lv[b[0]] - lv[a[0]]), top = Math.max(...body.map(([k]) => lv[k])), best = lv[mind[0][0]], low = body.reduce((a, b) => lv[b[0]] < lv[a[0]] ? b : a);
  const helper = habits(D).filter(t => statsOf(t)[low[0]] >= .5).sort((a, b) => statsOf(b)[low[0]] - statsOf(a)[low[0]])[0];
  const mine = PATHS.filter(p => follows((P.skills || {})[p.id]) && nextStep(p)).sort((a, b) => (P.skills[b.id].at || []).length - (P.skills[a.id].at || []).length);
  const walks = [...(P.walks || [])].reverse(), book = Object.entries(P.book || {}), beaten = book.reduce((n, [, b]) => n + b.n, 0), fast = book.filter(([, b]) => b.best).sort((a, b) => a[1].best - b[1].best)[0], hours = bossHours(P);
  return page('level', { tab: 'level', title: T('Level {0}', s.level), sub: h`${roll(num(xpAt(s.level + 1) - s.xp))} ${T('XP to level {0}', s.level + 1)}`, side: !wide() && h`<a class="icon" href="#/settings" aria-label="${T('Settings')}">${ICON.settings}</a>`, stage: levelStage() }, h`
<section class="stats"><h2>${top === lv[low[0]] ? T('Your body') : helper ? T('{0} is behind. Train it with {1}', T(low[1]), helper.name) : T('{0} is behind. No habit trains it yet', T(low[1]))}</h2>
<dl class="mind">${mind.map(([k, name]) => h`<div style="--w: ${(lv[k] / best).toFixed(3)}"><dt>${T(name)}</dt><dd>${roll(lv[k])}</dd></div>`)}</dl></section>
<section class="paths"><h2>${mine.length ? T('Next step on each path') : T('Skill paths')}</h2>${mine.map(p => { const [name, goal] = nextStep(p); return h`<a class="skill" href="#/path/${p.id}" data-k="${p.id}"><span><b>${T(name)}</b><small>${T(goal)}</small></span>${steps(p)}</a>`; })}${go(T('All {0} paths', PATHS.length), '', '#/paths')}</section>
${(walk.canWalk || walks.length > 0) && h`<section class="walks"><header><h2>${T('Walks')}</h2>${walk.canWalk && h`<a class="btn" href="#/walk" data-do="walk">${walk.live ? T('Back to your walk') : T('Start a walk')}</a>`}</header>${walks.slice(0, 3).map(walkRow)}${walks.length > 3 && go(T('All {0} walks', walks.length), '', '#/walks')}</section>`}
<section class="bosses"><h2>${beaten === 1 ? T('1 boss beaten') : T('{0} bosses beaten', beaten)}</h2>${fast && h`<div class="row"><span>${T('Fastest: {0}', T(fast[0]))}</span><b>${fastest(fast[1].best)}</b></div>`}${go(T('Boss hours'), hours.on ? T('{0} to {1}', hourText(hours.from), hourText(hours.to)) : T('Off'), '#/settings')}${go(T('Days without'), '', '#/clean')}</section>`);
}

export function pathPage(p) {
  const k = (D.player.skills || {})[p.id] || {}, at = k.at || [], n = at.length, first = p.after && PATHS.find(x => x.id === p.after[0]), zone = STAT_ZONE[Object.keys(p.st)[0]];
  return page('path', { back: ['level', T('Level')], title: T(p.name), sub: first ? T('Easier after {0}, step {1}', T(first.name), p.after[1]) : T('{0} of {1} steps learned', n, p.steps.length),
    stage: stage({ page: 'path' + p.id, focus: zone, side: 'r', move: moveOf(p.name), lit: { [zone]: +(n / p.steps.length).toFixed(3) }, ring: [n / p.steps.length, p.steps.length] }, '') }, h`
<ol class="ladder">${p.steps.map(([name, goal, how], i) => h`<li class="${i < n ? 'done' : i === n ? 'next' : 'later'}" data-k="${i}"><details name="steps"${i === n && h` open`}><summary><b>${T(name)}</b><small>${T(goal)}</small></summary><p>${T(how)}</p></details><button class="learn" data-do="learn" data-id="${p.id}" data-v="${i}" aria-pressed="${yn(i < n)}" aria-label="${T(name)}"${(i > n || i < n - 1) && h` disabled`}>${i < n ? dateText(at[i], { day: 'numeric', month: 'short' }) : i === n && T('Did it')}</button></li>`)}</ol>
<section class="rows">${flip(T('Show it on the Level page'), follows(k), 'follow', p.id)}</section>`);
}
export const pathsPage = () => page('paths', { back: ['level', T('Level')], title: T('Skill paths') }, h`<section>${PATHS.map(p => h`<a class="skill" href="#/path/${p.id}" data-k="${p.id}"><span><b>${T(p.name)}</b><small>${nextStep(p) ? T('Next: {0}', T(nextStep(p)[0])) : T('Path finished')}</small></span>${steps(p)}</a>`)}</section>`);

// ── Walks ──
const three = (...a) => h`<dl class="three">${a.map(([v, name]) => h`<div><dd>${v}</dd><dt>${name}</dt></div>`)}</dl>`;
const pace = s => s.m >= 50 ? mmss(s.mov / s.m * 1e6) : '-';
const map = route => route && route.length > 1 && (() => { const pts = walk.line(route, 326, 188), [a, b] = [pts.split(' ')[0], pts.split(' ').at(-1)].map(x => x.split(',')); return h`<svg class="map" role="img" aria-label="${T('Your route')}" viewBox="-16 -16 358 220"><polyline points="${pts}" pathLength="1"/><circle cx="${a[0]}" cy="${a[1]}" r="5"/><circle class="end" cx="${b[0]}" cy="${b[1]}" r="7"/></svg>`; })();
export function livePage() {
  const s = walk.now();
  return page('walk', { back: ['level', T('Level')], title: T('Walk'), stage: stage({ page: 'walk', move: 'walk', loop: true, side: 'r', lit: { feet: 1, calves: 1, thighs: 1 }, ring: [s.m % 1000 / 1000, 1] }, '') }, h`<p class="km"><b>${roll((s.m / 1000).toFixed(2))}</b> ${T('km')}</p>${three([mmss(s.secs * 1000), T('time')], [pace(s), T('per km')], [roll(num(s.steps)), T('steps')])}
${map(walk.live.route) || h`<p class="hint">${walk.live.gps ? T('Waiting for GPS. It works best outside.') : T('Allow location and your route shows up here.')}</p>`}
<p class="hint">${T('It keeps going with the screen off.')}</p><button class="btn big" data-do="endWalk">${T('End walk')}</button>`);
}
export function walkPage(w) {
  const route = walk.routes()[w.id], s = route ? walkSums(route) : w;
  return page('walk', { back: ['level', T('Level')], title: dayText(w.d) }, h`<p class="km"><b>${(w.m / 1000).toFixed(2)}</b> ${T('km')}</p>${three([mmss((w.mov || w.min * 60) * 1000), T('moving')], [pace({ m: w.m, mov: w.mov || w.min * 60 }), T('per km')], [num(w.steps || 0), T('steps')])}
${map(route)}<section class="rows">${(s.sp || []).map((sec, i) => h`<div class="row"><span>${T('Km {0}', i + 1)}</span><b>${mmss(sec * 1000)}</b></div>`)}${w.climb > 0 && h`<div class="row"><span>${T('Climbed')}</span><b>${T('{0} m', w.climb)}</b></div>`}
${fold(T('Delete walk'), '', h`<p class="hint">${T('Its XP goes too.')}</p><button class="btn warn" data-do="removeWalk" data-id="${w.id}">${T('Delete')}</button>`, 'warn')}</section>`);
}
export const walksPage = () => { const w = [...(D.player.walks || [])].reverse(); return page('walks', { back: ['level', T('Level')], title: T('Walks'), sub: T('{0} km in all', (w.reduce((n, x) => n + x.m, 0) / 1000).toFixed(1)) }, w.map(walkRow)); };

// ── The boss ──
export function bossPage() {
  const day = today(), P = D.player, b = boss(P, day), hours = bossHours(P), back = h`<a class="btn big" href="#/" data-do="back">${T('Back to today')}</a>`;
  const show = (state, scene, top, rest) => h`<div class="page boss ${state}" data-k="#/boss"><main class="boss" data-k="${state}" tabindex="-1">${top}${stage({ page: 'boss' + state, side: 'r', ...scene }, '')}${rest}</main></div>`;
  if (b && b.state === 'won') { const xp = (P.bonus || []).findLast(x => x.d === day && x.k === 'dboss'); return show('won', { lit: Object.fromEntries(Object.keys(ZONES).map(z => [z, 1])), ring: [1, 1], cheer: true }, h`<p>${T('{0} beaten', T(b.name))}</p><h1>${T('+{0} XP {1}', xp ? xp.xp : bossXP(b, score(D, day).level), T(STATS.find(s => s[0] === b.stat)[1]))}</h1>`, h`<b class="clock">${mmss(b.won - b.at)}</b>${back}`); }
  if (b && b.state === 'on') { const zone = STAT_ZONE[b.stat]; return show('on', { move: moveOf(b.task), loop: true, beat: zone, lit: { [zone]: 1 }, ring: [+((b.until - Date.now()) / (b.until - b.at)).toFixed(3), 1] }, h`<p>${T(b.name)}</p><h1>${T('{0} before it stops', T(b.task))}</h1>`, h`<b class="clock" role="timer" data-until="${b.until}">${mmss(b.until - Date.now())}</b><button class="btn big" data-do="winBoss">${T('Done, stop the clock')}</button><button class="plain" data-do="skipBoss">${T('Not today')}</button>`); }
  return show('none', { lit: {}, ring: [0, 1] }, h`<p>${T('Daily boss')}</p><h1>${!b ? T('Boss alarms are off') : b.state === 'gone' ? T('{0} got away. A new one comes tomorrow', T(b.name)) : T('It comes between {0} and {1}', hourText(hours.from), hourText(hours.to))}</h1>`, back);
}

// ── Gwen ──
const rich = s => new Html(esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<i>$1</i>'));
// "Gwen, send this to my phone" on the PC
function sent(f) {
  const url = gwen.fileUrl(f), size = f.size < 1e6 ? T('{0} KB', Math.ceil(f.size / 1e3)) : T('{0} MB', (f.size / 1e6).toFixed(1));
  return h`<a class="file" href="${url}" target="_blank" rel="noopener">${/^image\/(png|jpeg|gif|webp)$/.test(f.type) ? h`<img src="${url}" alt="${f.name}">` : h`<b>${f.name}</b> ${size}`}</a>`;
}
export function gwenPage() {
  const { chat, talk } = gwen, day = today(), ready = gwen.hasKit() || pcUrl() || EXE;
  return page('gwen', { tab: 'gwen', title: 'Gwen', side: N && h`<button class="hey" data-do="hey" aria-pressed="${yn(N.heyGwenOn())}">${N.heyGwenOn() ? T('Hey Gwen is on') : T('Hey Gwen is off')}</button>` }, h`
<section class="chat" aria-label="${T('Chat')}">${!chat.length && h`<p class="hint">${ready ? T('Tell her what you did, or ask her to remind you of something.') : T('Gwen lives on your PC. Add its address in Settings, or a Claude key and she answers without it.')}</p>`}
${chat.map((m, i) => m.role === 'user' ? h`<p class="me" data-k="m${i}">${m.content}</p>` : h`<div class="her${m.error && h` error`}" data-k="m${i}">${(!m.file || m.content !== m.file.name) && h`<p>${rich(m.content)}</p>`}${m.file && sent(m.file)}${(m.did || []).map(x => h`<p class="hint">${x}</p>`)}${(m.show || []).map(id => { const t = D.tasks.find(x => x.id === id); return t && (t.recurring ? habitRow(t, day) : todoRow(t, day)); })}</div>`)}${talk.busy && h`<p class="dots" data-k="busy" role="status"><span class="sr">${T('Gwen is typing')}</span><i></i><i></i><i></i></p>`}</section>
${talk.voice ? h`<div class="say voice ${talk.phase}" data-k="voice"><i class="wave"><i></i><i></i><i></i><i></i></i><p aria-live="polite">${talk.text || (talk.phase === 'listen' ? T('Listening') : talk.phase === 'speak' ? T('Gwen is talking') : T('Thinking'))}</p><button class="icon" data-do="talk" aria-label="${T('Stop')}">${ICON.stop}</button></div>`
  : h`<form class="say field" data-k="say" data-send="ask"><label><span class="sr">${T('Message Gwen')}</span><input name="text" data-type="draft" placeholder="${T('Message Gwen')}" autocomplete="off" enterkeyhint="send" maxlength="4000"></label>${ui.draft || !gwen.canTalk ? h`<button class="icon" data-k="send" aria-label="${T('Send')}">${ICON.send}</button>` : h`<button class="icon" type="button" data-k="mic" data-do="talk" aria-label="${T('Talk to Gwen')}">${ICON.mic}</button>`}</form>`}`);
}

// ── Settings ──
export const look = () => localStorage.getItem('dt_look') || 'dark';
export const motion = () => localStorage.getItem('dt_motion') || 'auto';
const seg = (label, name, now, options) => h`<div class="seg" role="group" aria-label="${label}">${options.map(([k, text]) => h`<button data-do="${name}" data-v="${k}" aria-pressed="${yn(now === k)}">${text}</button>`)}</div>`;
function syncText() {
  if (!link.code) return T('Not connected');
  if (link.failed) return EXE ? T('Not saved yet') : T('Not answering');
  const m = Math.floor((Date.now() - link.at) / 6e4);
  return !link.at ? T('Connecting') : m < 1 ? T('Synced just now') : m < 60 ? T('Synced {0} min ago', m) : m < 1440 ? T('Synced {0} h ago', Math.floor(m / 60)) : T('Synced {0}', dayText(ymd(new Date(link.at))));
}
export function settingsPage() {
  const alerts = { habits: true, evening: '21:00', ...read('dt_alerts', {}) }, quiet = { from: '23:00', to: '07:00', ...read('dt_quiet', {}) }, prayer = read('dt_prayer', {}), hours = bossHours(D.player), here = place(), cfg = gwen.cfg(), pc = ui.pc;
  const ring = N ? N.notifOn() : 'Notification' in window && Notification.permission === 'granted', city = here && CITIES.find(c => Math.abs(c[1] - here.lat) < .02 && Math.abs(c[2] - here.lon) < .02);
  return page('settings', { back: ['level', T('Level')], tab: wide() ? 'settings' : '', title: T('Settings') }, h`
${group(N ? T('Alerts from this phone') : T('Alerts on this device'), h`${!ring && ('Notification' in window || N) && tap(T('Alerts are blocked'), T('Turn on'), 'askNotif')}
${flip(T('Habit reminders'), alerts.habits, 'alertHabits')}
${fold(T('What\'s still open'), alerts.evening ? clockText(alerts.evening) : T('Off'), h`<p class="hint">${T('One look in the evening at the habits you haven\'t ticked. All done means no alert.')}</p>${input(T('Time'), 'evening', alerts.evening, 'time')}${alerts.evening && h`<button class="btn" data-do="noEvening">${T('Turn off')}</button>`}`)}
${flip(T('Prayer times'), prayer.remind && here, 'alertPrayer')}
${pick(T('Prayer city'), 'city', city ? city[0] : here ? 'here' : '', [...(here ? [] : [['', T('Pick one')]]), ...CITIES.map(c => [c[0], T(c[0])]), ['here', T('Where I am')]])}
${fold(T('Reminders every few hours'), T('{0} to {1}', hourText(quiet.to), hourText(quiet.from)), h`<p class="hint">${T('They only ring between these times.')}</p>${input(T('From'), 'quietTo', quiet.to, 'time')}${input(T('Until'), 'quietFrom', quiet.from, 'time')}`)}
${fold(T('Boss hours'), hours.on ? T('{0} to {1}', hourText(hours.from), hourText(hours.to)) : T('Off'), h`<p class="hint">${T('One boss a day comes at a surprise time in these hours.')}</p>${flip(T('Daily boss'), hours.on, 'bossOn')}${hours.on && h`${input(T('From'), 'bossFrom', hours.from, 'time')}${input(T('Until'), 'bossTo', hours.to, 'time')}`}`)}
${ring && tap(T('Send a test alert'), T('Try it'), 'testAlert')}`, !N && (EXE ? T('They pop up while the PC is on. Your phone rings by itself.') : T('They pop up while DayTrack is open. The phone app rings by itself.')))}
${group(T('Look'), h`${seg(T('Look'), 'look', look(), [['dark', T('Dark')], ['light', T('Light')], ['auto', T('Auto')]])}${pick(T('Language'), 'lang', isAr() ? 'ar' : 'en', [['en', 'English'], ['ar', 'العربية']])}`)}
${group(T('Animations'), seg(T('Animations'), 'motion', motion(), [['on', T('On')], ['less', T('Reduced')], ['auto', T('Follow system')]]), motion() === 'auto' && still.matches && T('Animations are turned off on this device. Tap On to see them here.'))}
${group('Gwen', h`${N && flip('Hey Gwen', N.heyGwenOn(), 'hey')}${!EXE && fold(T('Claude key'), gwen.hasKit() ? T('Saved') : T('None'), h`<p class="hint">${T('With a key from console.anthropic.com she answers when your PC is off. It stays on this device.')}</p><form class="field" data-send="claudeKey"><label><span class="sr">${T('Claude key')}</span><input name="key" type="password" placeholder="sk-ant-…" autocomplete="off"></label><button class="icon" aria-label="${T('Save')}">${ICON.check}</button></form>`)}${fold(T('Clear the chat'), '', h`<p class="hint">${T('This deletes the messages on this device.')}</p><button class="btn warn" data-do="clearChat">${T('Clear the chat')}</button>`)}`)}
${group(T('Your data'), h`${fold(EXE ? T('Your phone') : T('Your PC'), syncText(), h`${!EXE && input(T('PC address'), 'pc', cfg.pc, 'url', h` placeholder="https://…" autocapitalize="off" spellcheck="false"`)}${input(T('Gwen\'s key'), 'gwenKey', cfg.key, 'password', h` autocomplete="off"`)}
${link.code ? h`<div class="btns"><button class="btn" data-do="syncNow">${T('Sync now')}</button><button class="btn" data-do="copyCode">${T('Copy the sync code')}</button><button class="btn" data-do="stopSync">${T('Stop syncing')}</button></div>` : h`<p class="hint">${T('Paste the sync code from your other device, or start with this one.')}</p><form class="field" data-send="join"><label><span class="sr">${T('Sync code')}</span><input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${T('Sync code')}"></label><button class="icon" aria-label="${T('Connect')}">${ICON.check}</button></form><button class="btn" data-do="startSync">${T('Start here')}</button>`}
${N && pc && h`<p class="hint">${pc.gwen ? T('Your PC is on and Gwen is running.') : T('Your PC is on. Gwen isn\'t running.')}</p><div class="btns">${!pc.gwen && h`<button class="btn" data-do="pcDo" data-v="start">${T('Start Gwen')}</button>`}<button class="btn" data-do="pcDo" data-v="lock">${T('Lock the PC')}</button>${pc.old && h`<button class="btn" data-do="pcDo" data-v="update">${T('Update DayTrack there')}</button>`}</div>`}`)}
${tap(T('Save a backup'), T('One file'), 'backup')}
<label class="row"><span>${T('Open a backup')}</span><span class="v">${T('Choose a file')}</span><input class="sr" type="file" accept=".json,application/json" data-on="restore"></label>
${N && N.canLock() && flip(T('Lock with fingerprint'), (localStorage.getItem('dt_lock') || 'off') !== 'off', 'lock')}
${ui.build > 0 && tap(T('Version'), ui.update > ui.build ? T('Update to {0}', ui.update) : ui.update ? T('{0}, up to date', ui.build) : ui.build, ui.update > ui.build ? 'update' : 'checkUpdate')}`)}`);
}

// ── Days without something ──
export const cleanPage = () => page('clean', { back: ['level', T('Level')], title: T('Days without') }, h`<section class="rows">${(D.player.quits || []).map(q => { const n = cleanRun(q, today()); return h`<details class="row" name="rows" data-k="${q.id}"><summary><span>${q.name}</span><b>${n}</b></summary><div class="in"><p class="hint">${T('Counting since {0}. A slip starts the count again, the days before it keep their XP.', dayText(q.from))}</p><div class="btns"><button class="btn" data-do="slip" data-id="${q.id}">${T('I slipped today')}</button><button class="btn warn" data-do="dropQuit" data-id="${q.id}">${T('Stop counting')}</button></div></div></details>`; })}</section>
<form class="field" data-k="quit" data-send="quit"><label><span class="sr">${T('What are you staying away from?')}</span><input name="name" placeholder="${T('Add: sugar')}" autocomplete="off" maxlength="60"></label><button class="icon" aria-label="${T('Add')}">${ICON.check}</button></form>`);

export const lockPage = () => h`<main class="locked page" data-k="locked"><h1>DayTrack</h1><button class="btn big" data-do="unlock">${T('Unlock')}</button></main>`;
