import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { blobStore, json, keyOk, lambda } from '../lib/fn.mjs';
import { synced, text } from '../lib/gwen.mjs';
import { clock, did, isOn, isRamadan, habits, plus, prayers, todos, ymd } from '../../web/core.js';

// The PC, for the phone and for Gwen's own programs there. See desktop/API.md.
const files = () => blobStore('daytrack-files');

async function status() {
  let gwen = false;
  try { gwen = (await fetch('http://127.0.0.1:5052/daytrack/ping', { signal: AbortSignal.timeout(1500) })).ok; } catch (e) { /* she isn't running */ }
  const day = ymd(new Date()), at = (await synced())?.player.city, on = isRamadan(day), pray = on && at && Object.fromEntries(prayers(day, at.lat, at.lon).map(p => [p.name, clock(p.min)]));
  let nth = 0; while (on && isRamadan(plus(day, -nth))) nth++;
  return { pc: true, gwen, version: globalThis.dtHooks?.version || null, ramadan: { active: on, day: nth || null, ...(pray && { iftar: pray.Maghrib, suhoor: pray.Fajr }) } };
}
// What's on the list for the next day, things with a time first. Before 5 in the morning that's the day that already started.
async function tomorrow() {
  const now = new Date(), day = plus(ymd(now), now.getHours() < 5 ? 0 : 1), D = await synced() || { tasks: [] };
  const list = [...habits(D).filter(t => isOn(t, day) && !did(t, day)), ...todos(D).filter(t => !t.done.length && (!t.date || t.date <= day))].map(t => ({ name: t.name, time: t.reminder?.time?.padStart(5, '0') || null }));
  return { date: day, tomorrow: list.sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).slice(0, 20) };
}
// "Gwen, send this to my phone": words, a picture or a file, into her chat. Files are kept for 7 days.
async function send(body) {
  const words = String(body.text || '').trim().slice(0, 5000), m = String(body.file || body.image || '').match(/^data:([\w.+-]+\/[\w.+-]+)?(?:;[^,]*)?;base64,(.+)$/);
  if (!words && !m) return json(400, { error: 'text, image or file needed' });
  if (!m) { await text(words); return json(200, { ok: true }); }
  if (m[2].length > 27e6) return json(413, { error: 'Files up to 20 MB' });
  const id = crypto.randomBytes(16).toString('hex'), name = String(body.name || 'file').replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 120), type = m[1] || 'application/octet-stream', store = files();
  for (const { key } of (await store.list()).blobs) if (+key.split('-')[0] < Date.now() - 7 * 864e5) await store.delete(key);
  await store.setJSON(`${Date.now()}-${id}`, { name, type, b64: m[2] });
  await text(words || name, { file: { id, name, type, size: Math.round(m[2].length * .75) } });
  return json(200, { ok: true, id });
}
async function file(id) { // the id is random and the link works without her key, so the phone's own downloader can open it
  const { blobs } = await files().list(), hit = /^[a-f0-9]{32}$/.test(id) && blobs.find(b => b.key.endsWith('-' + id)), f = hit && await files().get(hit.key, { type: 'json' });
  if (!f) return json(404, { error: 'Files are kept for 7 days' });
  const show = /^image\/(png|jpeg|gif|webp)$/.test(f.type); // only pictures open in the browser, everything else downloads
  return { statusCode: 200, headers: { 'Content-Type': show ? f.type : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=604800', 'Content-Disposition': `${show ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}` }, body: Buffer.from(f.b64, 'base64') };
}
// Start-Gwen.bat in Documents\Gwen
function start() {
  const dir = process.env.DT_GWEN_DIR || '', bat = ['Start-Gwen-Remote.bat', 'Start-Gwen.bat'].find(f => dir && fs.existsSync(path.join(dir, f)));
  if (!bat) return json(404, { error: 'Start-Gwen.bat is not in Documents\\Gwen' });
  spawn('cmd.exe', ['/d', '/c', bat], { cwd: dir, detached: true, windowsHide: true, stdio: 'ignore' }).unref();
  return json(200, { ok: true });
}

const handler = async event => {
  const q = event.queryStringParameters;
  if (event.httpMethod === 'GET' && q.file) return file(q.file);
  let body = {};
  if (event.httpMethod === 'POST') try { body = JSON.parse(event.body) || {}; } catch (e) { return json(400, { error: 'Bad request' }); }
  if (!keyOk(body.key || q.key)) return json(401, { error: 'Wrong Gwen key' });
  if (event.httpMethod === 'GET') return json(200, q.tomorrow ? await tomorrow() : await status());
  const { update } = globalThis.dtHooks || {};
  switch (body.action) {
    case 'send': return send(body);
    case 'start': return start();
    case 'lock':
      if (process.platform !== 'win32') return json(501, { error: 'Windows only' });
      spawn('rundll32.exe', ['user32.dll,LockWorkStation'], { detached: true, stdio: 'ignore' }).unref();
      return json(200, { ok: true });
    case 'update':
      if (!update) return json(501, { error: 'Only in DayTrack.exe' });
      setTimeout(update, 300); // the phone gets its answer before the app closes
      return json(200, { ok: true });
    case 'report': return json(200, { ok: true }); // Gwen's watchdog still says every minute what's open. Nothing here needs it anymore.
  }
  return json(400, { error: 'Unknown action' });
};
export default lambda(handler);
