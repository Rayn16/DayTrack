// The shell: puts a screen on the page, handles every tap, sets the alerts, and talks to the phone.
import { D, N, EXE, PANEL, api, backup, joinSync, link, load, pcUrl, peek, place, read, readBackup, restore, save, say, startSync, stopSync, sync, upgrade, wakeSync, write } from './store.js';
import { amount, boss, bossHours, did, isOn, keepXP, habits, newTask, parse, plan, plus, prayers, praying, removeTask, score, setAmount, share, tick, tickedAt, winBoss, ymd, zoneOf } from './core.js';
import { CITIES, PATHS, PHONE } from './data.js';
import { T, isAr, clockText, dateText, mmss, timeOf } from './i18n.js';
import * as gwen from './gwen.js';
import * as walk from './walk.js';
import * as S from './screens.js';
import * as body from './figure.js';

const { ui } = S, today = () => ymd(new Date()), find = id => D.tasks.find(t => t.id === id), app = document.getElementById('app'), root = document.documentElement;

// ── Putting a screen on the page ──
// Changes only what's different, so typed text, open rows and focus stay and what changes can move there
function morph(a, b) {
  let x = a.firstChild;
  for (const y of [...b.childNodes]) {
    let m = x;
    while (m && !(m.nodeName === y.nodeName && m.dataset?.k === y.dataset?.k)) m = m.nextSibling;
    if (!m) { a.insertBefore(y, x); continue; }
    while (x !== m) { const gone = x; x = x.nextSibling; gone.remove(); }
    x = m.nextSibling;
    if (m.isEqualNode(y)) continue;
    if (m.nodeType === 3) { m.data = y.data; continue; }
    for (const { name } of [...m.attributes]) if (!y.hasAttribute(name) && name !== 'open') m.removeAttribute(name);
    for (const { name, value } of y.attributes) if (m.getAttribute(name) !== value) {
      m.setAttribute(name, value);
      if (name === 'value' && m !== document.activeElement) m.value = value;
    }
    if (m.dataset.own === undefined) morph(m, y); // the lines and the rolling numbers fill themselves
    if (m.dataset.v !== undefined && m.tagName === 'SELECT') m.value = m.dataset.v;
  }
  while (x) { const gone = x; x = x.nextSibling; gone.remove(); }
}

const route = () => { try { return decodeURIComponent(location.hash).replace(/^#\/?/, '').split('/'); } catch (e) { return ['']; } };
function view() {
  if (locked) return S.lockPage();
  const [name, id] = route(), t = id && find(id), w = id && (D.player.walks || []).find(w => w.id === id), p = PATHS.find(p => p.id === id);
  switch (name) {
    case 'habit': case 'todo': return t && (t.recurring ? S.habitPage(t) : S.todoPage(t));
    case 'level': return S.levelPage();
    case 'path': return p && S.pathPage(p);
    case 'paths': return S.pathsPage();
    case 'walk': return id ? w && S.walkPage(w) : walk.live && S.livePage();
    case 'walks': return S.walksPage();
    case 'gwen': return S.gwenPage();
    case 'settings': return S.settingsPage();
    case 'boss': return S.bossPage();
    case 'clean': return S.cleanPage();
  }
}
let shown = null, bar = '', top = 0; // top: where the new screen starts
function render() {
  const box = document.createElement('template'), page = view(), turned = shown !== null && shown !== location.hash;
  const old = turned ? [...app.children].filter(el => !el.matches('nav')).map(el => [el, el.getBoundingClientRect()]) : [];
  if (!page && location.hash !== '#/') history.replaceState({ d: depth }, '', '#/');
  box.innerHTML = (page || S.todayPage()).s;
  morph(app, box.content);
  if (turned) {
    scrollTo(0, top); top = 0;
    app.querySelector('main').focus({ preventScroll: true });
    for (const [el, r] of old) if (!el.isConnected) { // the old screen fades out over the new one
      Object.assign(el.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
      ghost.append(el); el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }).onfinish = () => el.remove();
    }
  }
  if (shown !== location.hash) { shown = location.hash; toEnd(); }
  app.querySelectorAll('.roll').forEach(rollTo);
  body.look();
  const color = getComputedStyle(root).backgroundColor;
  if (color !== bar) { bar = color; document.querySelector('meta[name=theme-color]').content = color; body.repaint(); if (N) N.bars(...color.match(/\d+/g).slice(0, 3).map(Number)); }
}
const ghost = document.getElementById('ghost');
// The digits that changed roll to their new value. Half a second later it is plain text again.
function rollTo(el) {
  const to = el.dataset.n, was = el.was; if (was === to) return;
  el.was = to; el.textContent = to;
  if (body.calm()) return;
  const n = v => +String(v).replace(/[^\d.]/g, ''), old = (was || '').padStart(to.length), up = n(to) >= n(was || 0);
  el.replaceChildren(...[...to].map((c, i) => {
    const o = old[old.length - to.length + i], d = document.createElement('span');
    d.className = o === c ? 'dg' : up ? 'dg up' : 'dg dn'; d.dataset.c = c; d.dataset.o = o === c || o === ' ' ? '' : o; d.textContent = c; return d;
  }));
  setTimeout(() => { if (el.was === to) el.textContent = to; }, 600);
}
let due = false;
const draw = () => { if (!due) { due = true; queueMicrotask(() => { due = false; render(); }); } };
const toEnd = () => { if (route()[0] === 'gwen') scrollTo(0, root.scrollHeight); };

// ── Moving around ──
// d = how many screens deep. 0 is always Today, so Back walks home and then leaves the app.
let depth = 0;
const tops = {};
history.scrollRestoration = 'manual';
function go(href, replace) {
  tops[location.hash] = scrollY; ui.day = ui.entry = ''; top = 0;
  if (replace && depth) history.replaceState({ d: depth }, '', href); else history.pushState({ d: ++depth }, '', href);
  draw();
}
const back = () => { if (depth) history.back(); else draw(); };
function tab(href) {
  if (href === '#/') { if (depth) history.go(-depth); }
  else if (href !== location.hash) go(href, ['level', 'gwen', 'settings'].includes(route()[0]));
}
addEventListener('popstate', () => {
  depth = history.state ? history.state.d : 0; ui.day = ui.entry = '';
  if (gwen.talk.voice) gwen.hangUp();
  top = tops[location.hash] || 0; render();
});
// A page opened straight from a notification or the widget gets Today underneath it
function arrive() {
  if (history.state) { depth = history.state.d; return; }
  const to = location.hash;
  history.replaceState({ d: 0 }, '', '#/');
  if (to && to !== '#/') { history.pushState({ d: 1 }, '', to); depth = 1; }
}

// ── Messages at the bottom, and one question ──
const bubble = document.getElementById('say');
let fade;
function tell(text, label, undo) {
  bubble.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }));
  if (label) bubble.append(Object.assign(document.createElement('button'), { textContent: label, onclick: () => { bubble.classList.remove('on'); undo(); } }));
  bubble.classList.add('on');
  clearTimeout(fade); fade = setTimeout(() => bubble.classList.remove('on'), label ? 8000 : 4500);
}
document.addEventListener('say', e => tell(e.detail));
// Undo puts back only what the change took away, so a tick in the meantime stays
function undoable(text, change) {
  const tasks = [...D.tasks], player = { ...D.player };
  change();
  const gone = tasks.filter(t => !D.tasks.includes(t)), touched = Object.keys(D.player).filter(k => D.player[k] !== player[k]);
  save();
  tell(text, T('Undo'), () => { for (const t of gone) D.tasks.splice(tasks.indexOf(t), 0, t); for (const k of touched) D.player[k] = player[k]; save(); });
}
const ask = document.getElementById('ask');
function sure(text, yes) {
  ask.querySelector('p').textContent = text; ask.querySelector('[value=yes]').textContent = yes; ask.querySelector('[value=no]').textContent = T('Cancel');
  ask.returnValue = ''; ask.showModal();
  return new Promise(ok => { ask.onclose = () => ok(ask.returnValue === 'yes'); });
}
const buzz = ms => { if (N && navigator.vibrate) navigator.vibrate(ms); };
// Runs something that earns XP. A new level gets its moment.
function earn(change) {
  const before = score(D).level; change();
  const now = score(D).level;
  if (now > before) { body.pop(); buzz([12, 60, 12, 60, 40]); tell(T('Level {0}', now)); }
}

// ── Taps ──
const toAdd = () => { document.querySelector('.add input')?.focus(); if (N) N.keyboard(); };
function addTyped(habit) {
  if (!ui.typed.trim()) return;
  const p = parse(ui.typed, new Date(), place() && S.pray);
  habit = habit || !!p.days;
  D.tasks.push(newTask({ name: p.name, recurring: habit, days: p.days || [], date: habit ? null : p.date, reminder: p.every ? { type: 'interval', ...p.every } : p.time ? { type: 'time', time: p.time } : null }));
  document.querySelector('.add').reset(); ui.typed = ''; save();
}
const alerts = o => write('dt_alerts', { habits: true, evening: '21:00', ...read('dt_alerts', {}), ...o });
const quit = id => (D.player.quits || []).find(q => q.id === id);
const act = {
  back, unlock,
  pray() { ui.pray = !ui.pray; draw(); },
  addHabit() { addTyped(true); },
  tick(id, day) {
    const t = find(id), n = t.count && amount(t, day), now = day === today();
    if (t.count && now && !t.steps && t.count.target > 12) { ui.entry = ui.entry === id ? '' : id; render(); document.querySelector('.entry input')?.select(); return; }
    earn(() => {
      if (t.count && now && !t.steps) setAmount(D, t, day, n + (did(t, day) ? -1 : 1));
      else if (t.recurring) tick(D, t, day, !did(t, day));
      else tick(D, t, day, !t.done.length);
    });
    if (did(t, day)) buzz(12);
    save(day);
  },
  all(id) { ui.entry = ''; earn(() => tick(D, find(id), today(), true)); buzz(12); save(); },
  pickDay(_, day) { ui.day = ui.day === day ? '' : day; draw(); },
  day(id, k) {
    const t = find(id), all = [0, 1, 2, 3, 4, 5, 6], on = t.days.length ? t.days : all, next = on.includes(+k) ? on.filter(d => d !== +k) : [...on, +k].sort();
    t.days = next.length === 7 ? [] : next; save(); // none left means every day again
  },
  stat(id, k) {
    const t = find(id), mine = t.stats || [];
    t.stats = mine.includes(k) ? mine.filter(x => x !== k) : [...mine, k].slice(-3);
    if (!t.stats.length) delete t.stats; save();
  },
  move(id, by) {
    const L = habits(D), a = D.tasks.indexOf(find(id)), b = D.tasks.indexOf(L[L.indexOf(find(id)) + +by]);
    [D.tasks[a], D.tasks[b]] = [D.tasks[b], D.tasks[a]]; save();
  },
  remove(id) {
    const t = find(id);
    undoable(T('Deleted {0}', t.name), () => t.recurring ? removeTask(D, t) : D.tasks = D.tasks.filter(x => x !== t)); back();
  },
  toHabit(id) { Object.assign(find(id), { recurring: true, days: [], date: null }); save(); go('#/habit/' + encodeURIComponent(id), true); },
  steps(id) {
    const t = find(id);
    if (t.steps) delete t.steps;
    else if (!N.hasPerm('steps')) { asked = () => act.steps(id); return N.askPerm('steps'); }
    else { t.steps = true; t.count = { target: t.count ? t.count.target : 6000, unit: 'steps' }; t.counts = t.counts || {}; N.readSteps(); }
    save();
  },
  learn(id, i) {
    const old = (D.player.skills || {})[id] || {}, at = old.at || [];
    earn(() => { D.player.skills = { ...D.player.skills, [id]: { ...old, on: old.on ?? true, at: +i < at.length ? at.slice(0, -1) : [...at, today()] } }; });
    buzz(12); save();
  },
  follow(id, _, el) { D.player.skills = { ...D.player.skills, [id]: { at: [], ...(D.player.skills || {})[id], on: el.getAttribute('aria-checked') !== 'true' } }; save(); },
  walk() { walk.begin(); N.readSteps(); go('#/walk'); },
  endWalk() { const id = walk.end(); if (id) go('#/walk/' + id, true); else { say(T('That walk was too short to save.')); back(); } },
  removeWalk(id) { walk.remove(id); back(); },
  winBoss() {
    const b = boss(D.player, today());
    if (N) N.stopBoss();
    if (b && b.state === 'on') { earn(() => winBoss(D, b)); buzz([12, 80, 40]); save(); } else draw();
  },
  skipBoss() { const d = today(); if (N) N.stopBoss(); D.player.bosses = { ...D.player.bosses, [d]: { ...(D.player.bosses || {})[d], off: 1 } }; save(); back(); },
  hey() { N.heyGwen(!N.heyGwenOn()); },
  talk() { gwen.converse().then(ok => { if (ok === false) say(T('DayTrack needs the microphone for this.')); }); },
  clearChat() { gwen.clearChat(); say(T('The chat is empty.')); },
  askNotif() { if (N) N.askNotif(); else Notification.requestPermission().then(() => { arm(); draw(); }); },
  alertHabits(_, __, el) { alerts({ habits: el.getAttribute('aria-checked') !== 'true' }); arm(); draw(); },
  noEvening() { alerts({ evening: '' }); arm(); draw(); },
  alertPrayer(_, __, el) {
    if (!place()) return say(T('Pick your city first.'));
    write('dt_prayer', { ...read('dt_prayer', {}), remind: el.getAttribute('aria-checked') !== 'true' }); arm(); draw();
  },
  testAlert() { const body = T('This is how a reminder looks.'); if (N) N.show('DayTrack', body); else new Notification('DayTrack', { body }); },
  bossOn(_, __, el) { hours({ on: el.getAttribute('aria-checked') !== 'true' }); },
  look(_, v) { write('dt_look', v); root.dataset.look = v; draw(); },
  motion(_, v) { write('dt_motion', v); setMotion(); draw(); },
  backup() {
    const name = `daytrack-backup-${today()}.json`, text = backup();
    if (N) return say(N.saveFile(name, text) ? T('Saved to Downloads as {0}', name) : T('The backup could not be saved.'));
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
    a.click(); URL.revokeObjectURL(a.href);
  },
  lock(_, __, el) { const on = el.getAttribute('aria-checked') !== 'true'; unlock(() => { write('dt_lock', on ? 'app' : 'off'); draw(); }); }, // turning it off takes the fingerprint too
  checkUpdate() { checkUpdate(true); },
  update() { if (N) N.update(); else { fetch('/__dt/update', { method: 'POST' }).catch(() => {}); say(T('Downloading. DayTrack restarts by itself.')); } },
  syncNow() { wakeSync().then(ok => say(ok ? T('Synced just now') : T('Your PC is not answering. It may be off or asleep.'))); },
  async copyCode() {
    try { if (N) N.copy(link.code); else await navigator.clipboard.writeText(link.code); } catch (e) { return say(T('Copying did not work.')); }
    say(T('Copied. Keep it to yourself: it opens all your data.'));
  },
  async stopSync() { if (await sure(T('Stop syncing this device? What is on it stays.'), T('Stop syncing'))) { stopSync(); draw(); } },
  startSync() { startSync().then(draw); },
  async pcDo(_, action) {
    try {
      const r = await api('pc', { body: { key: gwen.cfg().key, action }, ms: 10000 }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error);
      say({ start: T('Starting Gwen. Give her a minute.'), lock: T('The PC is locked.'), update: T('The PC is updating DayTrack.') }[action]);
    } catch (e) { say(e.message || T('Your PC is not answering. It may be off or asleep.')); }
  },
  slip(id) { undoable(T('The count starts again tomorrow.'), () => { D.player.quits = D.player.quits.map(q => q.id === id ? { ...q, slips: [...new Set([...(q.slips || []), today()])] } : q); }); },
  dropQuit(id) { const q = quit(id); undoable(T('Deleted {0}', q.name), () => keepXP(D, 'Days without', () => { D.player.quits = D.player.quits.filter(x => x !== q); })); },
};
function hours(o) { D.player.bossCfg = { ...bossHours(D.player), ...D.player.bossCfg, ...o, onAt: Date.now() }; save(); } // onAt: no boss from earlier today shows up as missed
const reminder = (id, r) => { find(id).reminder = r; save(); };
const TIME = /^\d\d:\d\d$/;

// A row's field changed
const change = {
  name(id, v) { v = v.trim().slice(0, 80); if (v) find(id).name = v; save(); },
  remind(id, v) { reminder(id, !v ? null : v === 'time' ? { type: 'time', time: '18:00' } : { type: 'interval', h: 2, m: 0 }); },
  remindAt(id, v) { reminder(id, TIME.test(v) ? { ...find(id).reminder, type: 'time', time: v } : null); },
  remindEvery(id, v) { reminder(id, { type: 'interval', h: Math.floor(v / 60), m: v % 60 }); },
  before(id, v) { reminder(id, { ...find(id).reminder, before: +v }); },
  target(id, v) { const t = find(id); if (+v > 0) { t.count = { unit: '', ...t.count, target: +v }; t.counts = t.counts || {}; } else { delete t.count; delete t.steps; } save(); },
  unit(id, v) { const t = find(id); t.count = { ...t.count, unit: v.trim().slice(0, 20) }; save(); },
  date(id, v) { find(id).date = v || null; save(); },
  notes(id, v) { find(id).notes = v.slice(0, 4000); save(); },
  evening(_, v) { alerts({ evening: v }); arm(); draw(); },
  city(_, v) {
    const c = CITIES.find(c => c[0] === v), set = (name, lat, lon) => { D.player.city = { name, lat, lon }; save(); };
    if (c) return set(...c);
    navigator.geolocation.getCurrentPosition(p => set('', +p.coords.latitude.toFixed(3), +p.coords.longitude.toFixed(3)), () => { say(T('Your location did not come through. Pick a city instead.')); draw(); }, { timeout: 15000, maximumAge: 6e5 });
  },
  quietFrom(_, v) { if (TIME.test(v)) { write('dt_quiet', { to: '07:00', ...read('dt_quiet', {}), on: true, from: v }); arm(); draw(); } },
  quietTo(_, v) { if (TIME.test(v)) { write('dt_quiet', { from: '23:00', ...read('dt_quiet', {}), on: true, to: v }); arm(); draw(); } },
  bossFrom(_, v) { if (TIME.test(v)) hours({ from: v }); },
  bossTo(_, v) { if (TIME.test(v)) hours({ to: v }); },
  lang(_, v) { write('dt_lang', v); location.reload(); },
  pc(_, v) { gwen.setCfg({ pc: v.trim() }); gwen.tellPhone(); wakeSync(); draw(); },
  gwenKey(_, v) { gwen.setCfg({ key: v.trim() }); gwen.tellPhone(); pcState(); draw(); },
  async restore(_, __, el) {
    const file = el.files[0], d = file && readBackup(await file.text());
    el.value = '';
    if (!d) return file && say(T('That file is not a DayTrack backup.'));
    if (await sure(T('Replace everything here with this backup? It has {0} habits and to-dos.', d.tasks.length), T('Replace'))) { restore(d); say(T('Your backup is back.')); }
  },
};
const send = {
  add: () => addTyped(),
  amount(form, id) { ui.entry = ''; earn(() => setAmount(D, find(id), today(), +form.n.value)); if (did(find(id), today())) buzz(12); save(); },
  ask(form) { const text = form.text.value; if (gwen.talk.busy || !text.trim()) return; form.reset(); ui.draft = ''; gwen.ask(text); },
  claudeKey(form) { const ok = gwen.setClaudeKey(form.key.value.trim()); say(ok ? T('Saved. Gwen answers on this device now.') : T('A Claude key starts with sk-ant-')); if (ok) form.reset(); draw(); },
  async join(form) {
    const code = form.code.value.trim().toLowerCase();
    let d; try { d = await peek(code); } catch (e) { return say(T('Your PC is not answering. It may be off or asleep.')); }
    if (!d) return say(T('Nothing is saved under that code.'));
    if (D.tasks.length && !await sure(T('Replace what is on this device with the synced data?'), T('Replace'))) return;
    joinSync(code, d); upgrade(); say(T('Synced just now'));
  },
  quit(form) { const name = form.name.value.trim().slice(0, 60); if (!name) return; D.player.quits = [...(D.player.quits || []), { id: 'q' + newTask({}).id, name, from: today(), slips: [] }]; form.reset(); save(); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-do], a[href^="#/"]');
  if (held.open) { held.open = false; e.preventDefault(); return; }
  if (!el || el.disabled || el.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey)) return;
  if (el.tagName === 'A') e.preventDefault();
  if (el.dataset.do) act[el.dataset.do](el.dataset.id, el.dataset.v, el); else (el.closest('nav') ? tab : go)(el.getAttribute('href'));
});
// Holding a habit opens it, on a computer a right click does. A tap on a part of the body ticks its habit, or shows the move again.
const held = { timer: 0, open: false, x: 0, y: 0 };
function openHeld(el) { held.open = true; root.classList.add('held'); write('dt_held', '1'); buzz(18); go(el.dataset.hold); }
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-hold]'); clearTimeout(held.timer); held.open = false;
  if (el && e.pointerType !== 'mouse') { held.x = e.clientX; held.y = e.clientY; held.timer = setTimeout(openHeld, 420, el); }
});
document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) clearTimeout(held.timer); });
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { clearTimeout(held.timer); root.classList.remove('held'); });
document.addEventListener('contextmenu', e => { const el = e.target.closest('[data-hold]'); if (!el && !held.open) return; e.preventDefault(); if (el && !held.open) { openHeld(el); held.open = false; root.classList.remove('held'); } });
addEventListener('part', e => {
  if (route()[0]) return body.play();
  const day = today(), mine = habits(D).filter(t => zoneOf(t) === e.detail && (isOn(t, day) || did(t, day))), t = mine.find(t => !did(t, day)) || mine.length === 1 && mine[0];
  if (t) act.tick(t.id, day);
});
document.addEventListener('change', e => { const { on, id } = e.target.dataset; if (on) change[on](id, e.target.value, e.target); });
document.addEventListener('submit', e => { const { send: to, id } = e.target.dataset; if (to) { e.preventDefault(); send[to](e.target, id); } });
document.addEventListener('input', e => { const { type } = e.target.dataset; if (type) { ui[type] = e.target.value; draw(); } });
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === 'Escape' && !ask.open) { if (typing) e.target.blur(); else if (PANEL) fetch('/__dt/panel', { method: 'POST' }).catch(() => {}); else back(); }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || locked || route()[0]) return;
  const t = habits(D)[e.key - 1];
  if (t) act.tick(t.id, today());
  else if (e.key === '/') { e.preventDefault(); toAdd(); }
});

// ── Alerts ──
// The phone gets the next month and rings it by itself. A computer rings while DayTrack is open or next to the clock.
let bell, later;
function arm() { clearTimeout(later); later = setTimeout(armNow, 400); }
function alarms(from) { // everything that should ring from a moment on
  const a = { habits: true, evening: '21:00', ...read('dt_alerts', {}) }, day = ymd(new Date(from));
  return {
    ...plan(D, { quiet: read('dt_quiet', {}), prayer: { remind: read('dt_prayer', {}).remind, loc: place() }, habits: a.habits, evening: a.evening, t: T, time: clockText }, from),
    bosses: Array.from({ length: 14 }, (_, i) => boss(D.player, plus(day, i))).filter(b => b && b.until > from && !b.won && !b.off).map(b => ({ at: b.at, until: b.until, title: T(b.name), body: T('{0} before it stops', T(b.task)), quiet: praying(b.at, place()) })),
  };
}
function armNow() {
  const now = Date.now(), { items, at, bosses } = alarms(now);
  if (N) { N.reminders(JSON.stringify({ items, at })); N.bosses(JSON.stringify(bosses)); N.widget(JSON.stringify(widget())); return; }
  if (PANEL || !('Notification' in window) || Notification.permission !== 'granted') return;
  const next = Math.min(...at.filter(x => x[1] !== 'last').map(x => x[0]), ...bosses.filter(b => b.at > now).map(b => b.at));
  clearTimeout(bell);
  if (next < Infinity) bell = setTimeout(async () => {
    if (Date.now() < next) return armNow(); // still more than a day away
    await sync(); // it can be done on the phone by now
    const p = alarms(next - 1), ring = [...p.at.filter(x => x[0] === next).map(x => [x[1], p.items[x[1]]]), ...p.bosses.filter(b => b.at === next).map(b => ['boss', b])];
    if (Date.now() - next < 6e5) for (const [tag, x] of ring) {
      const body = x.open ? S.list(habits(D).filter(t => isOn(t, today()) && !did(t, today())).map(t => t.name)) : x.body;
      if (body) new Notification(x.title, { body, tag }).onclick = () => EXE ? fetch('/__dt/show', { method: 'POST' }) : focus();
    }
    armNow();
  }, Math.min(next - now, 864e5));
}
// What the home screen widget draws. It works out the day by itself, so it's right at midnight with the app closed.
function widget() {
  const day = today(), here = place();
  return {
    day, ar: isAr(), rest: T('Rest'), empty: T('No habits yet'), more: T('{0} more', '{0}'),
    habits: habits(D).map(t => ({ id: t.id, name: t.name, days: t.days, done: did(t, day) ? (tickedAt(D, t, day) ? clockText(timeOf(tickedAt(D, t, day)), true) : '✓') : '', share: share(t, day), steps: !!t.steps, zone: zoneOf(t) })),
    names: Array.from({ length: 7 }, (_, i) => dateText(plus('2026-01-04', i), { weekday: 'long' })),
    prayers: here ? Array.from({ length: 30 }, (_, i) => plus(day, i)).flatMap(d => prayers(d, here.lat, here.lon).map(p => [new Date(d + 'T00:00:00').setMinutes(p.min), `${T(p.name)} ${clockText(p.min)}`])) : [],
  };
}

// ── The phone ──
let asked = null; // what to do after a permission is given
const latest = {};
function takeActions() {
  let n = 0;
  for (const a of JSON.parse(N.takeActions() || '[]')) {
    const t = find(a.taskId);
    if (!t) continue;
    if (a.action === 'done' && !did(t, a.date)) { tick(D, t, a.date, true, a.at || Date.now()); n++; }
    if (a.action === 'undo' && did(t, a.date)) { tick(D, t, a.date, false); n++; }
    if (a.action === 'tomorrow' && !t.recurring && !t.done.length) { t.date = plus(t.date || a.date, a.days || 1); n++; }
  }
  if (n) save();
}
function takeShare() { // text or a link shared from another app becomes a to-do
  const d = JSON.parse(N.takeShare() || 'null');
  if (!d) return;
  const text = String(d.text || '').trim(), url = (text.match(/https?:\/\/\S+/) || [])[0];
  const name = String(d.subject || '').trim() || text.replace(/https?:\/\/\S+/g, '').trim().split('\n')[0].trim() || (url && URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : '');
  if (!name) return;
  const t = newTask({ name: name.slice(0, 80), notes: text.slice(0, 2000) });
  D.tasks.push(t); save(); go('#/todo/' + t.id);
}
async function pcState() {
  if (!N || !gwen.cfg().key || !pcUrl()) return;
  try {
    const r = await api('pc', { query: '?key=' + encodeURIComponent(gwen.cfg().key), ms: 8000 });
    ui.pc = r.ok ? await r.json() : null;
    if (ui.pc) ui.pc.old = await newest('desktop') > (Number(String(ui.pc.version || '').split('.')[2]) || Infinity);
  } catch (e) { ui.pc = null; }
  draw();
}
function resume() {
  if (N) { takeActions(); takeShare(); if (walk.live || habits(D).some(t => t.steps)) N.readSteps(); gwen.pullTexts(); }
  wakeSync(); arm(); draw(); checkUpdate();
}
window.dt = {
  resume, shared: takeShare, unlock: ok => { const then = afterUnlock; afterUnlock = null; if (ok && then) then(); },
  open(to) { if (to === '#/') tab(to); else if (location.hash !== to) go(to); },
  back() { if (ask.open) { ask.close(); return true; } if (!depth) return false; history.back(); return true; },
  wake() { this.open('#/gwen'); gwen.converse(true); },
  add() { if (depth) { addEventListener('popstate', toAdd, { once: true }); tab('#/'); } else toAdd(); },
  perm(ok) { const then = asked; asked = null; if (ok && then) then(); draw(); arm(); },
  hey: () => draw(),
  steps(s) {
    if (!s) return;
    walk.setSteps(s.today);
    const t = habits(D).find(t => t.steps && t.count), day = today();
    let n = 0;
    if (t) for (const [d, k] of Object.entries({ ...s.days, [day]: s.today })) if (d >= (t.createdAt || day) && d <= day && k > amount(t, d)) { setAmount(D, t, d, k); n++; }
    if (n) save();
  },
  latest: (tag, n) => { (latest[tag] || []).splice(0).forEach(ok => ok(n)); },
  update: (state, msg) => say({ downloading: T('Downloading the update'), installing: T('Installing'), allow: T('Allow DayTrack to install updates, then tap Update again.') }[state] || msg || T('The update did not work.')),
  speech() {}, spoken() {},
};
window.dtPanelShow = () => { load(); render(); toAdd(); }; // the exe shows its small window

// ── Lock ──
let locked = false, away = 0, afterUnlock = null;
const lockOn = () => N && N.canLock() && (localStorage.getItem('dt_lock') || 'off') !== 'off';
function unlock(then) { afterUnlock = typeof then === 'function' ? then : () => { locked = false; draw(); }; N.unlock(); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away = Date.now(); return; }
  if (away && Date.now() - away > 6e4 && lockOn()) { locked = true; unlock(); }
  if (!N) resume();
});

// ── New versions ──
async function newest(tag) {
  const seen = read('dt_upd', {});
  if (seen[tag] && Date.now() - seen[tag].at < 6 * 36e5) return seen[tag].n;
  let n = 0;
  try { const r = await fetch(`https://api.github.com/repos/Rayn16/DayTrack/releases/tags/${tag}`, { signal: AbortSignal.timeout(8000) }); if (r.ok) n = Number(((await r.json()).body || '').match(/Build (\d+)/)?.[1]) || 0; } catch (e) { /* offline */ }
  // GitHub allows 60 checks an hour per network. The phone app can read the release page instead.
  if (!n && N) n = await new Promise(ok => { (latest[tag] = latest[tag] || []).push(ok); setTimeout(ok, 20000, 0); N.latest(tag); });
  if (n) write('dt_upd', { ...read('dt_upd', {}), [tag]: { n, at: Date.now() } });
  return n || (seen[tag] ? seen[tag].n : 0);
}
async function checkUpdate(now) {
  if (!N && !EXE) return;
  if (now) { const c = read('dt_upd', {}); delete c[N ? 'app' : 'desktop']; write('dt_upd', c); }
  try { ui.build = N ? N.build() : (await (await fetch('/__dt/info')).json()).build || 0; } catch (e) { return; }
  ui.update = await newest(N ? 'app' : 'desktop');
  if (now && ui.update <= ui.build) say(ui.update ? T('You have the newest DayTrack.') : T('GitHub did not answer. Try again later.'));
  draw();
}

// ── The clock ──
let minute = 0, fight = '', date = '';
setInterval(() => {
  if (document.hidden) return;
  const now = Date.now(), b = boss(D.player, today()), m = Math.floor(now / 6e4), state = b ? b.state : '';
  document.querySelectorAll('[data-until]').forEach(el => { el.textContent = mmss(el.dataset.until - now); });
  if (walk.live && route()[0] === 'walk' && !route()[1]) { walk.pull(); draw(); }
  if (m !== minute || state !== fight) draw();
  if (m !== minute && walk.live) N.readSteps();
  if (date && date !== today()) arm();
  minute = m; fight = state; date = today();
}, 1000);

document.addEventListener('data', () => { draw(); arm(); });
document.addEventListener('synced', () => { if (route()[0] === 'settings') draw(); });
let messages = 0;
document.addEventListener('gwen', () => { const more = gwen.chat.length + gwen.talk.busy !== messages; messages = gwen.chat.length + gwen.talk.busy; draw(); if (more) setTimeout(toEnd); });
matchMedia('(min-width: 900px)').addEventListener('change', draw);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
const still = matchMedia('(prefers-reduced-motion: reduce)');
function setMotion() { const m = S.motion(); root.dataset.motion = m === 'less' || m === 'auto' && still.matches ? 'less' : 'on'; }
still.addEventListener('change', () => { setMotion(); draw(); });

// ── Start ──
root.lang = isAr() ? 'ar' : 'en'; root.dir = isAr() ? 'rtl' : 'ltr';
root.dataset.look = S.look(); setMotion();
// Android makes every font bigger by the phone's own text size. The boss clock already fills the screen, so app.css takes that out again
root.style.setProperty('--zoom', parseFloat(getComputedStyle(document.body).fontSize) / 16);
load(); upgrade(); arrive(); walk.resume();
if (lockOn()) { locked = true; unlock(); }
if (N) N.words(JSON.stringify(Object.fromEntries(PHONE.map(s => [s, T(s)]))));
render(); body.start(); gwen.tellPhone(); resume(); pcState();
if (/[?&]talk=1/.test(location.search)) gwen.converse(true);
if (PANEL || /[?&]add=1/.test(location.search)) toAdd();
if (!N && !EXE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
if (N) N.ready();
