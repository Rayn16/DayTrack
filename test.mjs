// npm test: the rules in web/core.js, run in Node. No browser needed.
process.env.TZ = 'Asia/Riyadh';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as C from './web/core.js';
import { BOSSES, CITIES, PATHS, PHONE, STATS, ZONES } from './web/data.js';

const now = new Date('2026-12-29T14:21:00'); // a Tuesday
const habit = (name, done = [], o = {}) => C.newTask({ name, recurring: true, done, createdAt: '2026-01-01', ...o }, now);
const data = (tasks, player = {}) => ({ ...structuredClone(C.SHAPE), tasks, player });

test('typed to-dos', () => {
  const pray = day => C.prayers(day, 21.5433, 39.1728);
  for (const [text, name, date, time, days, every] of [
    ['dentist thursday at 4', 'Dentist', '2026-12-31', '16:00'],
    ['Dentist Thursday at 4:30', 'Dentist', '2026-12-31', '16:30'],
    ['call Sara tomorrow', 'Call Sara', '2026-12-30', null],
    ['buy sunscreen', 'Buy sunscreen', null, null],
    ['pay money to a friend', 'Pay money to a friend', null, null],
    ['buy 5 marbles', 'Buy 5 marbles', null, null],
    ['call mom at 8', 'Call mom', '2026-12-29', '20:00'],
    ['gym at 9am', 'Gym', '2026-12-30', '09:00'],
    ['remind me to renew my licence on the 5th of january', 'Renew my licence', '2027-01-05', null],
    ['meeting next tuesday at 15:00', 'Meeting', '2027-01-05', '15:00'],
    ['pushups every day', 'Pushups', null, null, []],
    ['gym every sunday and tuesday at 6', 'Gym', null, '18:00', [0, 2]],
    ['stretch every morning at 7', 'Stretch', null, '07:00', []],
    ['drink water every 2 hours', 'Drink water', null, null, [], { h: 2, m: 0 }],
    ['gym after asr', 'Gym', '2026-12-29', '15:49'],
    ['موعد الأسنان الخميس الساعة 4', 'موعد الأسنان', '2026-12-31', '16:00'],
    ['ضغط كل يوم', 'ضغط', null, null, []],
    ['النادي كل خميس الساعة ٦', 'النادي', null, '18:00', [4]],
    ['اتصل على أمي بكرة بعد المغرب', 'اتصل على أمي', '2026-12-30', '18:11'],
  ]) assert.deepEqual(C.parse(text, now, pray), { name, date, time, days: days || null, every: every || null }, text);
});

test('prayer times match the Umm al-Qura calendar for Jeddah', () => {
  assert.deepEqual(C.prayers('2026-12-29', 21.5433, 39.1728).map(p => C.clock(p.min)), ['05:39', '12:25', '15:29', '17:50', '19:20']);
  assert.equal(C.nextPrayer({ lat: 21.5433, lon: 39.1728 }, now).in, 68);
  assert.deepEqual(['15:28', '15:29', '15:48', '15:49'].map(t => C.praying(+new Date('2026-12-29T' + t), { lat: 21.5433, lon: 39.1728 })), [false, true, true, false]);
});

test('ticking and full days', () => {
  const a = habit('Run', ['2026-12-25', '2026-12-27', '2026-12-28']), b = habit('Gym', [], { days: [0] }), D = data([a, b]);
  C.tick(D, a, '2026-12-29', true, +now);
  assert.deepEqual(D.completedDays, ['2026-12-29'], 'Gym is off on a Tuesday');
  assert.equal(C.tickedAt(D, a, '2026-12-29'), +now);
  C.tick(D, a, '2026-12-29', false);
  assert.deepEqual([D.completedDays, C.tickedAt(D, a, '2026-12-29')], [[], 0]);
});

test('a habit finds its place on the body', () => {
  const zone = (name, extra) => C.zoneOf(habit(name, [], extra));
  assert.deepEqual(['Pushup', 'Pullup', 'Running', 'Walk', 'Water', 'Core', 'Read 10 pages', 'تمرين ضغط'].map(n => zone(n)), ['chest', 'back', 'calves', 'feet', 'neck', 'core', 'head', 'chest']);
  assert.equal(zone('Pushup', { stats: ['legs'] }), 'thighs', 'what you picked wins over the name');
  assert.deepEqual(['Pushup', 'Pull ups', 'Morning run', 'Squats', 'Read'].map(C.moveOf), ['pushup', 'pullup', 'run', 'squat', '']);
  for (const zones of [['chest'], ['chest', 'chest', 'chest', 'chest', 'chest'], ['neck', 'chest', 'back', 'core', 'hands', 'thighs', 'calves', 'feet', 'head', 'arms', 'feet', 'head']]) {
    const all = C.around(zones), rows = Math.max(...['l', 'r'].map(s => all.filter(p => p.side === s).length)), step = Math.min(.23, 1 / rows) - 1e-9;
    assert.deepEqual(all.map(p => p.zone), zones, 'in the order of the habits');
    for (const s of ['l', 'r']) { const ys = all.filter(p => p.side === s).map(p => p.y).sort((a, b) => a - b); assert.ok(ys.every((y, i) => y >= -1e-9 && y + step <= 1 + 1e-6 && (!i || y - ys[i - 1] >= step)), `${zones.length} labels, side ${s}: ${ys}`); }
    assert.ok(Math.abs(all.filter(p => p.side === 'l').length * 2 - zones.length) <= 1, 'both sides carry the same');
  }
});

test('every label points at its own part of the body', () => {
  const v = new DataView(new Uint8Array(readFileSync('web/figure.bin')).buffer), names = [...Object.keys(ZONES), 'arms', 'arms']; // the last two: triceps, biceps
  for (const [zone, { spot: [x, y, z] }] of Object.entries(ZONES)) {
    let best = 1e9, part;
    for (let o = 0; o < v.byteLength; o += 10) { const d = Math.hypot(v.getInt16(o, true) / 20 - x, v.getInt16(o + 2, true) / 20 - y, v.getInt16(o + 4, true) / 20 - z); if (d < best) { best = d; part = names[v.getUint8(o + 9)]; } }
    assert.equal(part, zone); assert.ok(best < 45, `${zone}: ${best}`);
  }
});

test('counts', () => {
  const t = habit('Read', [], { count: { target: 10, unit: 'pages' }, counts: {} }), D = data([t], { v2: '2026-01-01' }), d = '2026-12-29';
  C.setAmount(D, t, d, 5); assert.deepEqual([C.share(t, d), C.did(t, d), C.score(D, d).xp], [.5, false, 10]);
  C.setAmount(D, t, d, 12); assert.deepEqual([C.amount(t, d), C.did(t, d), C.score(D, d).xp], [12, true, 50]);
  C.setAmount(D, t, d, 3); assert.deepEqual([C.amount(t, d), C.did(t, d), D.completedDays.length], [3, false, 0]);
  C.setAmount(D, t, d, 2.5); assert.equal(C.amount(t, d), 2.5);
});

test('deleting a habit keeps its XP', () => {
  const a = habit('Pushup', ['2026-12-01', '2026-12-02']), D = data([a, habit('Read')]), before = C.score(D, '2026-12-29');
  C.removeTask(D, a, '2026-12-29');
  const after = C.score(D, '2026-12-29');
  assert.deepEqual([D.tasks.length, after.xp, after.st, after.today], [1, before.xp, before.st, 0]);
});

test('levels', () => {
  assert.deepEqual([0, 99, 100, 299, 300, 13600].map(x => C.levelOf(x)), [1, 1, 2, 2, 3, 17]);
  assert.equal(C.xpAt(17), 13600);
});

test('the daily boss is the same one every device picks', () => {
  const P = { bossCfg: { on: true, from: '12:00', to: '22:00', seed: 'abc12345' } }, b = C.boss(P, '2026-12-29', +now);
  assert.deepEqual(b, C.boss(structuredClone(P), '2026-12-29', +now));
  assert.ok(b.at >= C.stamp('2026-12-29', 720) && b.until <= C.stamp('2026-12-29', 1320));
  const D = data([], P), xp = C.winBoss(D, b, b.at + 60e3);
  assert.equal(C.score(D, '2026-12-29').xp, xp);
  assert.deepEqual([C.boss(D.player, '2026-12-29').state, D.player.book[b.name].best], ['won', 60e3]);
});

test('the reminder plan', () => {
  const water = habit('Water', [], { reminder: { type: 'interval', h: 1, m: 0 } }), run = habit('Run', ['2026-12-29'], { reminder: { type: 'time', time: '17:30' } });
  const dentist = C.newTask({ name: 'Dentist', date: '2026-12-31', reminder: { type: 'time', time: '16:00', before: 60 } });
  const flight = C.newTask({ name: 'Flight', date: '2027-01-02', reminder: { type: 'time', time: '09:30', before: 1440 } });
  const { items, at } = C.plan(data([water, run, dentist, flight]), { quiet: { from: '22:00', to: '08:00' }, prayer: { remind: true, loc: { lat: 21.5433, lon: 39.1728 } } }, +now);
  const when = key => at.filter(x => x[1] === key).map(x => { const d = new Date(x[0]); return `${C.ymd(d)} ${C.clock(d.getHours() * 60 + d.getMinutes())}`; });
  assert.deepEqual(when(water.id).slice(0, 8), ['15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'].map(t => '2026-12-29 ' + t).concat('2026-12-30 08:00'), 'quiet at night');
  assert.equal(when(run.id)[0], '2026-12-30 17:30', 'done today, so tomorrow');
  assert.deepEqual([when(dentist.id), items[dentist.id].body, when(flight.id), items[flight.id].body], [['2026-12-31 15:00'], 'Today at {0}', ['2027-01-01 09:30'], 'Tomorrow at {0}']);
  assert.deepEqual([items[dentist.id].once, items[run.id].once, items.pAsr.prayer], [true, false, true]);
  assert.equal(when('pAsr')[0], '2026-12-29 15:29');
  assert.ok(at.every((x, i) => !i || x[0] >= at[i - 1][0]) && at.every(x => items[x[1]]));
  assert.equal(at.at(-1)[1], 'last');
});

test('broken data', () => {
  assert.deepEqual(C.clean(null), {});
  assert.deepEqual(C.clean({ tasks: 'x', completedDays: ['2026-01-01', 5] }), { completedDays: ['2026-01-01'] });
  const good = habit('Fine', ['2026-01-01']);
  assert.equal(JSON.stringify(C.clean({ tasks: [good, null, { id: 1 }] }).tasks), JSON.stringify([good]), 'a healthy task is not touched');
  const bad = C.clean({ tasks: [{ id: 7, name: 'Old', recurring: true, reminder: '17:00', count: { target: 0 } }], player: { walks: 5, level: 3 } });
  assert.deepEqual([bad.tasks[0].id, bad.tasks[0].reminder, bad.tasks[0].days, bad.tasks[0].count, bad.player], ['7', { type: 'time', time: '17:00' }, [], undefined, { level: 3 }]);
});

test('every sentence has its Arabic', async () => {
  const { default: AR } = await import('./web/ar.js');
  const said = readdirSync('web').filter(f => f.endsWith('.js') && f !== 'ar.js').flatMap(f => [...readFileSync('web/' + f, 'utf8').matchAll(/\b[Tt]\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
  const known = [...STATS.map(s => s[1]), ...PATHS.flatMap(p => [p.name, ...p.steps.flat()]), ...BOSSES.flatMap(b => [b[0], b[1], b[3]]), ...CITIES.map(c => c[0]), ...C.PRAYERS, ...PHONE, 'AM', 'PM'], all = new Set([...said, ...known]);
  assert.deepEqual([...all].filter(s => !AR[s]), [], 'missing in web/ar.js');
  assert.deepEqual(Object.keys(AR).filter(s => !all.has(s)), [], 'no longer used');
  for (const s in AR) assert.deepEqual([...AR[s].matchAll(/\{\d\}/g)].map(String).sort(), [...s.matchAll(/\{\d\}/g)].map(String).sort(), s);
});

test('every file is valid JavaScript', async () => {
  const { execFileSync } = await import('node:child_process');
  for (const f of readdirSync('web').filter(f => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', 'web/' + f]);
});

test('the offline copy has every file', async () => {
  const sw = readFileSync('web/sw.js', 'utf8');
  const files = readdirSync('web', { recursive: true }).filter(f => /\.\w+$/.test(f) && !['index.html', 'sw.js'].includes(f));
  assert.deepEqual(files.filter(f => !sw.includes(f.replace(/^fonts\W|\.woff2$/g, ''))), []);
});

test('the page and the phone app know each other', async () => {
  const read = (dir, end) => readdirSync(dir).filter(f => f.endsWith(end)).map(f => readFileSync(dir + '/' + f, 'utf8')).join('\n');
  const web = read('web', '.js'), java = read('android/app/src/main/java/com/rayn16/daytrack', '.java'), all = (s, re) => [...new Set([...s.matchAll(re)].map(m => m[1]))].sort();
  assert.deepEqual(all(web, /\bN\.(\w+)\(/g), all(java, /@JavascriptInterface public \w+ (\w+)\(/g), 'window.DayTrackNative');
  const dt = web.slice(web.indexOf('window.dt = {'), web.indexOf('\n};', web.indexOf('window.dt = {')));
  assert.deepEqual(all(java, /\bjs\("(\w+)\(/g).filter(f => !new RegExp(`\\b${f}\\b *[(:,]`).test(dt)), [], 'window.dt');
  assert.deepEqual(PHONE.filter(s => !java.includes(`"${s}"`)), [], 'PHONE has a text the phone app never says');
});
