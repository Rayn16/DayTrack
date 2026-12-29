// Saving on this device and syncing with the PC.
// D is everything DayTrack knows. The same object goes to the sync server, so its shape can't change.
import { SHAPE, clean, settle, newTask, score, xpAt, ymd } from './core.js';
import { T } from './i18n.js';

export const N = window.DayTrackNative || null;             // the phone app
export const EXE = /Electron/.test(navigator.userAgent);    // DayTrack for Windows
export const PANEL = /[?&]panel=1/.test(location.search);   // its small Ctrl+Alt+D window
const KEYS = { tasks: 'dt_tasks', savedSessions: 'dt_sessions', calNotes: 'dt_notes', completedDays: 'dt_completed', moods: 'dt_moods', goals: 'dt_goals', lists: 'dt_lists', sleep: 'dt_sleep', player: 'dt_player', life: 'dt_life' };

export const say = text => document.dispatchEvent(new CustomEvent('say', { detail: text }));
const changed = () => document.dispatchEvent(new Event('data'));

// ── This device ──
// A value that can't be read is put aside as <key>_bad, never written over
const setAside = key => { try { localStorage.setItem(key + '_bad', localStorage.getItem(key)); } catch (e) { console.error(key, e); } };
export function read(key, fallback) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try { return JSON.parse(raw) ?? fallback; } catch (e) { setAside(key); return fallback; }
}
let full = false;
export function write(key, value) {
  try { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); full = false; return true; } catch (e) {
    if (!full) say(T('No space left on this device. Your last change was not saved.'));
    full = true; return false;
  }
}

export const D = { ...structuredClone(SHAPE), updatedAt: 0 };
export function load() {
  const raw = {};
  let damaged = false;
  for (const k in KEYS) { raw[k] = read(KEYS[k]); if (raw[k] === undefined && localStorage.getItem(KEYS[k]) !== null) damaged = true; }
  const ok = clean(raw);
  for (const k in KEYS) {
    if (raw[k] !== undefined && !ok[k]) { setAside(KEYS[k]); damaged = true; }
    D[k] = ok[k] || structuredClone(SHAPE[k]);
  }
  D.updatedAt = Number(localStorage.getItem('dt_updated')) || 0;
  if (damaged) link.base = 0; // with no base the server adds the two copies together and drops nothing
}
function store() { for (const k in KEYS) if (!write(KEYS[k], D[k])) return; write('dt_updated', String(D.updatedAt)); }

// Every change ends here. day: the day that was edited, when it isn't today.
export function save(day) {
  const today = ymd(new Date());
  settle(D, today); if (day && day !== today) settle(D, day);
  D.updatedAt = Math.max(Date.now(), D.updatedAt + 1, link.base + 1); // always after the last sync, also when the other device's clock runs ahead
  store(); changed();
  clearTimeout(soon); soon = setTimeout(sync, 600);
}
let soon;

// First start after the redesign. The level never goes down: on the phone, the old app's own total is still in the widget's
// saved numbers, so whatever the new count leaves out is added once.
export function upgrade() {
  const P = D.player, before = JSON.stringify([P.v2, P.kept, P.bossCfg]), today = ymd(new Date());
  P.v2 = P.v2 || today;
  P.bossCfg = { on: true, from: '12:00', to: '22:00', onAt: Date.now(), ...P.bossCfg };
  P.bossCfg.seed = P.bossCfg.seed || Math.random().toString(36).slice(2, 10);
  if (N && !P.kept) {
    try {
      const hero = JSON.parse(N.oldWidget() || '{}').hero, gap = hero && hero.L ? xpAt(hero.L + 1) - hero.left - score(D).xp : 0;
      if (gap > 0) P.bank = [...(P.bank || []), { d: today, xp: Math.round(gap), sx: {}, what: 'DayTrack 1' }];
    } catch (e) { console.warn('Old level', e); }
    P.kept = 1;
  }
  const old = Object.keys(P.tick || {}).filter(d => d < ymd(new Date(Date.now() - 120 * 864e5)));
  old.forEach(d => delete P.tick[d]); // tick times are only shown for recent days
  if (before !== JSON.stringify([P.v2, P.kept, P.bossCfg])) save();
}

// Where the prayer times are for. Saved with the synced data, so one device sets it for all; the old app kept it per device.
export function place() {
  const p = D.player.city || read('dt_prayer', {}).loc;
  return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? p : null;
}

// ── The PC ──
// The phone talks to DayTrack.exe over Tailscale. In the exe and on the website it's the address the page came from.
export const pcUrl = () => (read('dt_gwen_cfg', {}).pc || '').trim().replace(/\/+$/, '');
export const bridge = () => EXE ? '/pc' : N ? pcUrl() + '/dt/pc' : pcUrl(); // Gwen on the PC
const post = body => body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
export const request = (url, body, ms = 15000, opts = post(body)) => fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });
export async function api(name, { query = '', body, ms } = {}) {
  if (!N) return request(`/.netlify/functions/${name}${query}`, body, ms);
  const pc = pcUrl();
  if (!pc) throw new Error('No PC address');
  // Sync has a public door on the PC (:8443) that works with Tailscale off, so that one is tried first
  if (name === 'sync' && pc.startsWith('https://')) {
    const r = await request(pc.replace(/:\d+$/, '') + ':8443/sync' + query, body, ms).catch(() => null);
    if (r && r.status !== 404) return r;
  }
  return request(`${pc}/dt/.netlify/functions/${name}${query}`, body, ms);
}

// ── Sync ──
// base = the server's copy this device last had. The server merges what changed on each side since then, so the phone and
// the PC can both change things and neither wipes the other.
const CODE = /^[a-f0-9]{32}$/;
export const link = { code: localStorage.getItem('dt_sync') || '', base: Number(localStorage.getItem('dt_sync_base')) || 0, at: Number(localStorage.getItem('dt_sync_at')) || 0, failed: false };
const setBase = t => { link.base = t; write('dt_sync_base', String(t)); };
function take(d) {
  const ok = clean(d); // a field that came in broken or not at all keeps this device's copy
  for (const k in KEYS) if (ok[k]) D[k] = ok[k];
  D.updatedAt = d.updatedAt; setBase(d.updatedAt);
  store(); changed();
}
const get = async query => { const r = await api('sync', { query: `${query}&code=${link.code}` }); if (!r.ok) throw new Error('Sync ' + r.status); return r.json(); };
const send = async body => { const r = await api('sync', { body: { code: link.code, ...body } }); if (!r.ok) throw new Error('Sync ' + r.status); return r.json(); };

let running = null, again = false, wait = 0;
export function sync() {
  if (!link.code) return Promise.resolve(false);
  if (running) { again = true; return running; }
  return running = (async () => {
    try {
      do {
        again = false;
        const there = D.updatedAt > link.base ? -1 : (await get('?ver=1')).updatedAt;
        if (there < link.base || !there) { // changes here, nothing on the server yet, or it went back to an older copy
          const sent = D.updatedAt = D.updatedAt || Date.now(), { updatedAt, ...data } = D;
          const { data: merged } = await send({ base: link.base || null, data: { ...data, updatedAt } });
          if (D.updatedAt !== sent) again = true;        // changed again meanwhile: the next round merges from the old base
          else if (merged.updatedAt !== sent) take(merged); // the other device had changes too
          else setBase(sent);
        } else if (there !== link.base) { const d = await get('?'); if (d && D.updatedAt <= link.base) take(d); else again = true; }
      } while (again);
      await inbox();
      link.at = Date.now(); write('dt_sync_at', String(link.at));
      link.failed = false; wait = 0;
    } catch (e) { link.failed = true; wait = Math.min(300, (wait || 15) * 2); }
    running = null; document.dispatchEvent(new Event('synced'));
    return !link.failed;
  })();
}
// To-dos Gwen adds on the PC wait there until this device takes them
async function inbox() {
  const list = await get('?inbox=1');
  if (!list || !list.length) return;
  for (const i of list) if (!D.tasks.some(t => t.id === i.id)) D.tasks.push(newTask({ id: String(i.id), name: i.name, date: i.date || null, reminder: i.time ? { type: 'time', time: i.time } : null }));
  save(); await send({ ack: list.map(i => i.id) });
}
// While the app is on screen it asks every 15 seconds; when the PC is off, less and less often
let last = 0;
setInterval(() => { if (!document.hidden && Date.now() - last > Math.max(15, wait) * 1000) { last = Date.now(); sync(); } }, 5000);
export const wakeSync = () => { wait = 0; last = Date.now(); return sync(); };

export function startSync() {
  link.code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  write('dt_sync', link.code); setBase(0); return wakeSync();
}
export async function peek(code) { // what a code would bring in, before it replaces anything
  if (!CODE.test(code)) return null;
  const r = await api('sync', { query: '?code=' + code }), d = r.ok ? await r.json() : null;
  return d && clean(d).tasks ? d : null;
}
export function joinSync(code, d) { link.code = code; write('dt_sync', code); take(d); }
export function stopSync() { link.code = ''; localStorage.removeItem('dt_sync'); setBase(0); }

// ── Backups ──
export function backup() { const { updatedAt, ...data } = D; return JSON.stringify({ ...data, exportedAt: new Date().toISOString(), version: 1 }, null, 1); }
export function readBackup(text) { try { const d = clean(JSON.parse(text)); return d.tasks ? d : null; } catch (e) { return null; } }
export function restore(d) { for (const k in KEYS) if (d[k]) D[k] = d[k]; upgrade(); save(); }

// The exe's window and its small panel share this storage
let other;
addEventListener('storage', e => { if (e.key === 'dt_updated') { clearTimeout(other); other = setTimeout(() => { load(); changed(); }, 50); } });
