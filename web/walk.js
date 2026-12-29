// Recording a walk. The phone keeps the route going with the screen off; this reads it, does the sums and saves it.
// Routes stay on the phone (dt_routes). Only the numbers sync.
import { D, N, read, save, write } from './store.js';
import { meters, walkSums, ymd } from './core.js';

export const routes = () => read('dt_routes', {});
export let live = null; // the walk that's going on: {t, s0, d, route, from}
let steps = 0;          // today's, from the phone
export const setSteps = n => { steps = n; if (live && live.s0 === null) live.s0 = n; };
export const canWalk = !!(N && N.walkStart);

export function begin() {
  if (!live) { live = { t: Date.now(), s0: steps || null, d: ymd(new Date()), route: [], from: 0, gps: false }; keep(); }
  live.gps = N.walkStart(); // false: Android is asking for the location first
}
const keep = () => write('dt_walk', { t: live.t, s0: live.s0, d: live.d });
export function resume() { // the app was closed in the middle of a walk
  const w = read('dt_walk', null);
  if (!w || live || !canWalk) return;
  if (N.walking()) live = { ...w, route: [], from: 0, gps: true };
  else localStorage.removeItem('dt_walk');
}
export function pull() {
  if (!live) return;
  if (!live.gps) { if (N.hasPerm('location')) live.gps = N.walkStart(); return; }
  for (const [lat, lon, alt, at, off] of JSON.parse(N.walkPoints(live.from))) {
    live.from++;
    const p = [+lat.toFixed(5), +lon.toFixed(5), alt === -9999 ? null : Math.round(alt), Math.max(0, Math.round((at - live.t) / 1000))], last = live.route.at(-1);
    if (off <= 35 && !(last && meters(last, p) < 3 && p[3] - last[3] < 20)) live.route.push(p);
  }
}
// With no GPS yet: 75 cm a step
export function now() {
  const s = walkSums(live.route), n = live.s0 === null ? 0 : Math.max(0, steps - live.s0), secs = Math.round((Date.now() - live.t) / 1000);
  return { ...s, m: s.m || Math.round(n * .75), mov: s.mov || secs, steps: n, secs };
}
export function end() { // the saved walk's id, or null when it was too short to keep
  pull(); N.walkStop();
  const w = live, s = now(), id = 'w' + w.t;
  live = null; localStorage.removeItem('dt_walk');
  if (s.m < 100) return null;
  const walk = { id, d: w.d, steps: s.steps, min: Math.round(s.secs / 60), m: s.m, mov: s.mov, climb: s.climb, fk: s.fk, sp: s.sp };
  if (w.route.length > 1) {
    Object.assign(walk, { start: w.route[0].slice(0, 2), end: w.route.at(-1).slice(0, 2) });
    const all = { ...routes(), [id]: w.route };
    Object.keys(all).sort().slice(0, -150).forEach(k => delete all[k]);
    write('dt_routes', all);
  }
  D.player.walks = [...(D.player.walks || []), walk].slice(-300);
  save(w.d);
  return id;
}
export function remove(id) { D.player.walks = D.player.walks.filter(w => w.id !== id); const all = routes(); delete all[id]; write('dt_routes', all); save(); }

// The route as a line in a w × h box
export function line(route, w, h) {
  const k = Math.cos(route[0][0] * Math.PI / 180), xs = route.map(p => p[1] * k), ys = route.map(p => -p[0]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0, s = Math.min(w / (dx || 1e-9), h / (dy || 1e-9), 1e6);
  return xs.map((x, i) => `${((x - x0) * s + (w - dx * s) / 2).toFixed(1)},${((ys[i] - y0) * s + (h - dy * s) / 2).toFixed(1)}`).join(' ');
}
