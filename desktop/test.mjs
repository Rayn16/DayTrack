// The PC's server, started for real with its data in a temporary folder and a pretend Claude: npm test
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daytrack-')), data = path.join(dir, 'data'), keys = path.join(dir, 'Gwen', 'daytrack.json');
fs.mkdirSync(path.dirname(keys)); fs.writeFileSync(keys, JSON.stringify({ key: 'k', anthropicKey: 'sk-ant-test' }));

let asked = [], says = 'Hi!', status = 200; // what Claude was asked, and what it answers
const claude = http.createServer(async (req, res) => {
  const parts = []; for await (const c of req) parts.push(c);
  asked.push(JSON.parse(Buffer.concat(parts)));
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(status === 200 ? { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: says }], stop_reason: 'end_turn' } : { error: { type: 'x', message: 'no' } }));
});
await new Promise(ok => claude.listen(0, '127.0.0.1', ok));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${claude.address().port}`;

const { start, dailyBackup, PORT } = createRequire(import.meta.url)('./server.js');
let updates = 0;
const server = await start({ dataDir: data, keysFile: keys, serverDir: path.resolve('server'), hooks: { version: '1.0.7', update: () => { updates++; } } });
after(() => { server.close(); claude.close(); fs.rmSync(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 100); });

const url = `http://127.0.0.1:${PORT}`, raw = (p, body) => fetch(url + p, body ? { method: 'POST', body: JSON.stringify(body) } : {});
const call = async (p, body) => { const r = await raw(p, body); return { status: r.status, ...await r.json() }; };
const code = 'c'.repeat(32), push = (base, d) => call('/.netlify/functions/sync', { code, base, data: d });
const habit = (id, name, more) => ({ id, name, recurring: true, days: [], done: [], reminder: null, ...more }), todo = (id, name, more) => ({ ...habit(id, name), recurring: false, date: null, ...more });

test('two devices change things between syncs and nothing gets lost', async () => {
  await push(null, { tasks: [habit('a', 'Water', { done: ['2026-10-01'] }), todo('b', 'Old')], player: { walks: [] }, updatedAt: 100 });
  // The phone ticks Water, adds a walk and deletes "Old". The PC, still on the first copy, renames Water and adds "Read".
  await push(100, { tasks: [habit('a', 'Water', { done: ['2026-10-01', '2026-10-08'] })], player: { walks: [{ id: 'w', m: 3000 }] }, updatedAt: 200 });
  const { data: m } = await push(100, { tasks: [habit('a', 'Water 2L', { done: ['2026-10-01'] }), todo('b', 'Old'), habit('c', 'Read')], player: { walks: [], bonus: [{ d: '2026-10-08', xp: 10 }] }, updatedAt: 300 });
  assert.deepEqual(m.tasks.map(t => [t.name, t.done.length]), [['Water 2L', 2], ['Read', 0]]);
  assert.deepEqual([m.player.walks.length, m.player.bonus.length, m.updatedAt], [1, 1, 301]);
  // A copy with no known start is only added
  const { data: u } = await push(undefined, { tasks: [todo('z', 'From an old copy')], player: {}, updatedAt: 50 });
  assert.deepEqual(u.tasks.map(t => t.id).sort(), ['a', 'c', 'z']);
});

test('an old backup on the PC takes nothing away from the phone', async () => {
  const c = 'e'.repeat(32), send = (base, d) => call('/.netlify/functions/sync', { code: c, base, data: d }), file = path.join(data, 'daytrack-sync', c + '.json');
  await send(null, { tasks: [habit('a', 'Water')], player: {}, updatedAt: 100 });
  const old = fs.readFileSync(file);
  await send(100, { tasks: [habit('a', 'Water'), habit('b', 'Read')], player: {}, updatedAt: 200 });
  fs.writeFileSync(file, old);
  const { data: m } = await send(200, { tasks: [habit('a', 'Water'), habit('b', 'Read'), habit('c', 'Walk')], player: {}, updatedAt: 300 });
  assert.deepEqual(m.tasks.map(t => t.id), ['a', 'b', 'c']);
});

test('the public door only opens for codes that are already here', async () => {
  const at = (await call('/.netlify/functions/sync?ver=1&code=' + code)).updatedAt;
  assert.equal((await call('/sync?ver=1&code=' + code)).updatedAt, at);
  assert.equal((await call('/sync/sync', { code, base: at, data: { tasks: [], player: {}, updatedAt: at + 5 } })).data.updatedAt, at + 5);
  for (const [p, body] of [['/sync?code=' + 'd'.repeat(32)], ['/sync?code=x'], ['/sync', { code: 'd'.repeat(32), data: { updatedAt: 1 } }], ['/sync', { key: 'k', action: 'status' }]]) assert.equal((await raw(p, body)).status, 404, p);
  const big = await raw('/sync', { code, data: { updatedAt: 1, junk: 'x'.repeat(6e6) } }).catch(() => null);
  assert.ok(!big || big.status === 413);
  assert.equal((await call('/sync?ver=1&code=' + code)).updatedAt, at + 5);
});

test('Gwen answers with her own persona, and only with her key', async () => {
  for (const p of ['gwen', 'pc']) assert.equal((await call('/api/' + p, { key: 'wrong', kit: true })).status, 401);
  assert.equal((await call('/.netlify/functions/gwen', { key: 'k', persona: 'You are Gwen of the pond.', memory: '- likes tea', notes: { dates: { '01-02': 'a big day' } } })).ok, true);
  const kit = await call('/dt/.netlify/functions/gwen', { key: 'k', kit: true });
  assert.equal(kit.apiKey, 'sk-ant-test'); assert.match(kit.system, /pond[^]*likes tea/);
  asked = []; says = 'Drink some water.';
  assert.equal((await call('/api/gwen', { key: 'k', context: 'It is late.', messages: [{ role: 'assistant', content: 'x' }, { role: 'user', content: 'hey' }] })).text, says);
  assert.deepEqual(asked[0].messages, [{ role: 'user', content: 'hey' }]); assert.match(asked[0].system, /pond[^]*It is late/); assert.equal(asked[0].model, 'claude-haiku-5-5');
  status = 401; assert.match((await call('/api/gwen', { key: 'k', messages: [{ role: 'user', content: 'hey' }] })).error, /key/); status = 200;
});

test('she texts first: good morning once, how did it go, and the week on Sunday', async () => {
  const { checkIn } = await import('./server/lib/gwen.mjs'), at = (d, h, m = 0) => new Date(2027, 0, d, h, m), last = () => asked[asked.length - 1].messages[0].content; // 3 January 2027 is a Sunday
  await push(undefined, { tasks: [habit('a', 'Water', { done: ['2026-12-31', '2027-01-01'] }), todo('d', 'Dentist', { date: '2027-01-02', reminder: { type: 'time', time: '16:00' } })], completedDays: ['2026-12-31', '2027-01-01'], player: {}, updatedAt: 9e14 });
  const news = async () => (await call('/api/gwen', { key: 'k', after: 0 })).messages.map(m => m.text);
  asked = []; says = '"Morning!"';
  await news(); // a phone is looking
  await checkIn(at(2, 7, 55)); assert.equal(asked.length, 0, 'not before eight');
  status = 400; await assert.rejects(checkIn(at(2, 8))); status = 200;
  await checkIn(at(2, 8, 5)); assert.deepEqual(await news(), ['Morning!'], 'tried again after Claude failed');
  assert.match(last(), /Water[^]*Dentist at 16:00[^]*2 days in a row[^]*a big day is today/);
  await checkIn(at(2, 8, 10)); assert.equal((await news()).length, 1, 'once a day');
  says = 'So, the dentist?';
  await checkIn(at(2, 17, 55)); assert.equal((await news()).length, 1);
  await checkIn(at(2, 18)); await checkIn(at(2, 18, 5)); assert.deepEqual(await news(), ['Morning!', 'So, the dentist?']); assert.match(last(), /"Dentist" at 16:00/);
  says = 'What a week.';
  await checkIn(at(3, 20)); assert.match(last(), /2 of the last 7 days[^]*Water 2 times/);
  const { messages } = await call('/api/gwen', { key: 'k', after: 0 });
  assert.equal(messages.length, 3); assert.deepEqual((await call('/api/gwen', { key: 'k', after: messages[1].at })).messages.map(m => m.text), ['What a week.']);
});

test('what Gwen\'s programs on the PC and the phone ask', async () => {
  const s = await call('/api/pc?key=k'); assert.deepEqual([s.pc, s.version, typeof s.ramadan.active], [true, '1.0.7', 'boolean']);
  await push(undefined, { tasks: [habit('r', 'Read'), habit('g', 'Gym', { reminder: { type: 'time', time: '18:00' } }), todo('far', 'Far away', { date: '2099-01-01' }), todo('x', 'Done', { done: ['2026-01-01'] })], player: {}, updatedAt: 91e13 });
  const t = await call('/api/pc?key=k&tomorrow=1'); assert.match(t.date, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(t.tomorrow.filter(x => ['Read', 'Gym', 'Far away', 'Done'].includes(x.name)), [{ name: 'Gym', time: '18:00' }, { name: 'Read', time: null }]);
  assert.equal((await call('/api/pc', { key: 'k', action: 'report', app: 'Code.exe' })).ok, true);
  assert.equal((await call('/api/pc', { key: 'k', action: 'start' })).status, 404);
  assert.equal((await call('/api/pc', { key: 'k', action: 'update' })).ok, true); await new Promise(ok => setTimeout(ok, 400)); assert.equal(updates, 1);
  for (const gone of ['house', 'save-reminder', 'backup', 'constructor']) assert.equal((await raw(`/api/${gone}?key=k`)).status, 404);
});

test('"send this to my phone": words, a picture and a file land in her chat', async () => {
  const b64 = s => Buffer.from(s).toString('base64'), since = Date.now() - 1, send = more => call('/api/pc', { key: 'k', action: 'send', ...more });
  assert.equal((await send({ text: 'https://example.com' })).ok, true);
  assert.equal((await send({ image: 'data:image/png;base64,' + b64('png'), name: 'screenshot.png' })).ok, true);
  const page = await send({ file: 'data:text/html;base64,' + b64('<script>'), name: 'a "b"/ملف.html' }); assert.match(page.id, /^[a-f0-9]{32}$/);
  assert.equal((await send({})).status, 400);
  const { messages: m } = await call('/api/gwen', { key: 'k', after: since });
  assert.deepEqual(m.map(x => [x.text, x.file?.type]), [['https://example.com', undefined], ['screenshot.png', 'image/png'], ['a _b__ملف.html', 'text/html']]);
  const pic = await raw('/dt/.netlify/functions/pc?file=' + m[1].file.id), doc = await raw('/api/pc?file=' + page.id);
  assert.deepEqual([pic.headers.get('content-type'), await pic.text()], ['image/png', 'png']);
  assert.deepEqual([doc.headers.get('content-type'), doc.headers.get('content-disposition').split(';')[0], await doc.text()], ['application/octet-stream', 'attachment', '<script>'], 'a page never opens in the browser');
  assert.equal((await raw('/api/pc?file=' + 'f'.repeat(32))).status, 404);
});

test('the daily backup has everything but the sent files, and 7 are kept', () => {
  const to = path.join(dir, 'Gwen', 'daytrack-backup'); fs.mkdirSync(to, { recursive: true });
  for (let i = 1; i < 10; i++) fs.writeFileSync(path.join(to, `daytrack-2026-01-0${i}.json`), '{}');
  fs.mkdirSync(path.join(data, 'daytrack-house'), { recursive: true }); fs.writeFileSync(path.join(data, 'daytrack-house', 'letter.json'), '{"text":"old"}'); // from before the redesign
  dailyBackup(data, to); dailyBackup(data, to);
  const all = fs.readdirSync(to).sort(), b = JSON.parse(fs.readFileSync(path.join(to, all[all.length - 1])));
  assert.equal(all.length, 7); assert.equal(all[0], 'daytrack-2026-01-04.json');
  assert.deepEqual([b['daytrack-sync'][code].tasks.length > 0, b['daytrack-gwen'].persona.memory, b['daytrack-house'].letter.text, b['daytrack-files']], [true, '- likes tea', 'old', undefined]);
});
