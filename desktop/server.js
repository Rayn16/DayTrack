// The DayTrack server, inside DayTrack.exe. It keeps the synced data in files on this PC, runs the functions in ../netlify,
// and passes calls for Gwen on to her own program. The phone comes in through Tailscale (https://<pc>.ts.net/dt/…).
// Sync alone also comes in through Tailscale Funnel (https://<pc>.ts.net:8443/sync), for when Tailscale is off on the phone.
const http = require('http'), fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');

const PORT = 5053, GWEN = 'http://127.0.0.1:5052';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; // the phone app's page has its own address

// get, setJSON, delete and list as in Netlify Blobs, with a JSON file for each key
function fileStore(dir) {
  return name => {
    const d = path.join(dir, name), file = k => path.join(d, encodeURIComponent(k) + '.json');
    return {
      async get(k) { try { return JSON.parse(fs.readFileSync(file(k), 'utf8')); } catch (e) { return null; } },
      async setJSON(k, v) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(file(k) + '.tmp', JSON.stringify(v)); fs.renameSync(file(k) + '.tmp', file(k)); },
      async delete(k) { fs.rmSync(file(k), { force: true }); },
      async list() { try { return { blobs: fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => ({ key: decodeURIComponent(f.slice(0, -5)) })) }; } catch (e) { return { blobs: [] }; } },
    };
  };
}

// Documents\Gwen\daytrack.json, which Gwen's own program keeps too: {"key", "anthropicKey"}
function loadKeys(file) {
  let k = {};
  try { k = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.warn('No keys at', file); }
  if (k.gwenKey || k.key) process.env.GWEN_KEY = k.gwenKey || k.key;
  if (k.anthropicKey) process.env.ANTHROPIC_API_KEY = k.anthropicKey;
  process.env.DT_GWEN_DIR = path.dirname(file);
}

// Once a day everything goes into Documents\Gwen\daytrack-backup\daytrack-YYYY-MM-DD.json. The last 7 are kept.
function dailyBackup(dataDir, dir) {
  const d = new Date(), p2 = n => String(n).padStart(2, '0'), file = path.join(dir, `daytrack-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`);
  if (fs.existsSync(file) || !fs.existsSync(dataDir)) return;
  const all = { at: d.toISOString() };
  for (const store of fs.readdirSync(dataDir)) {
    if (store === 'daytrack-files') continue; // sent to the phone, up to 20 MB each
    all[store] = {};
    for (const f of fs.readdirSync(path.join(dataDir, store))) if (f.endsWith('.json') && !f.startsWith('file-')) {
      try { all[store][decodeURIComponent(f.slice(0, -5))] = JSON.parse(fs.readFileSync(path.join(dataDir, store, f), 'utf8')); } catch (e) { console.error('Backup:', store, f, e.message); }
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(all));
  fs.renameSync(file + '.tmp', file);
  for (const old of fs.readdirSync(dir).filter(f => /^daytrack-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(0, -7)) fs.rmSync(path.join(dir, old));
}

// hooks: {version, update}, from main.js
async function start({ dataDir, keysFile, serverDir, hooks }) {
  loadKeys(keysFile);
  globalThis.dtStore = fileStore(dataDir);
  globalThis.dtHooks = hooks;
  const load = f => import(pathToFileURL(path.join(serverDir, f)).href), fns = {};
  for (const n of ['sync', 'gwen', 'pc']) fns[n] = (await load(`functions/${n}.mjs`)).default;
  const { checkIn } = await load('lib/gwen.mjs');

  async function answer(req, url, body) {
    const call = fn => fn(new Request('http://localhost' + url.pathname + url.search, { method: req.method, headers: { 'Content-Type': 'application/json' }, body }));
    const name = (url.pathname.match(/^\/(?:\.netlify\/functions|api)\/([a-z]+)$/) || [])[1];
    if (Object.hasOwn(fns, name)) return call(fns[name]);
    // The public door: only codes that are already here, so nobody outside can start one
    if (/^(?:\/sync){1,2}\/?$/.test(url.pathname)) {
      let code = url.searchParams.get('code');
      if (!code) try { code = JSON.parse(body).code; } catch (e) { /* no code */ }
      if (/^[a-f0-9]{32}$/.test(code || '') && await globalThis.dtStore('daytrack-sync').get(code)) return call(fns.sync);
    }
    if (url.pathname.startsWith('/pc/')) return fetch(GWEN + url.pathname.slice(3) + url.search, { method: req.method, headers: { 'Content-Type': 'application/json' }, body });
    return new Response('Not found', { status: 404 });
  }
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
      const url = new URL(req.url.replace(/^\/dt(?=\/)/, ''), 'http://localhost'), most = url.pathname.startsWith('/sync') ? 5e6 : 40e6;
      const parts = []; let size = 0;
      for await (const c of req) { if ((size += c.length) > most) { res.writeHead(413, { ...CORS, Connection: 'close' }); return res.end(); } parts.push(c); }
      const r = await answer(req, url, size ? Buffer.concat(parts) : undefined);
      res.writeHead(r.status, { ...Object.fromEntries([...r.headers].filter(([k]) => /^(content-(type|disposition)|cache-control|x-content-type-options)$/i.test(k))), ...CORS });
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.error('Server:', req.url.split('?')[0], e.message);
      if (!res.headersSent) res.writeHead(502, CORS);
      res.end();
    }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(PORT, '127.0.0.1', ok));

  const backup = () => { try { dailyBackup(dataDir, path.join(process.env.DT_GWEN_DIR, 'daytrack-backup')); } catch (e) { console.error('Backup:', e.message); } };
  setTimeout(backup, 6e4); setInterval(backup, 36e5);
  setInterval(() => checkIn().catch(e => console.error('Gwen\'s text:', e.message)), 3e5);
  return server;
}

module.exports = { start, PORT, dailyBackup };
