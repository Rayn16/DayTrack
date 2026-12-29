// Your body, drawn as 56,000 dots. One canvas stays on the page while the screens change around it: a screen says in its .stage
// what the body shows (data-scene), and this file flies it there, lights the parts, keeps the lines on their spots and moves it.
import { ZONES } from './data.js';

const canvas = document.getElementById('body'), root = document.documentElement, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
export const calm = () => root.dataset.motion === 'less';

// A value that moves like something with weight: k pulls, c brakes
const spring = (v = 0, k = 90, c = 19) => ({ v, to: v, vel: 0, step(dt) {
  if (calm()) { this.v = this.to; this.vel = 0; }
  for (let n = Math.ceil(dt / .008), h = dt / n; n--;) { this.vel += (k * (this.to - this.v) - c * this.vel) * h; this.v += this.vel * h; }
  return this.v;
}, set(x) { this.v = this.to = x; this.vel = 0; }, get busy() { return Math.abs(this.to - this.v) > .002 * Math.max(1, Math.abs(this.to)) || Math.abs(this.vel) > .01; } });

// ── The dots ──
// Zones in the order of ZONES, then the two halves of the arm: they go with the arms habit, or with the chest and the back when there is none.
const NAMES = [...Object.keys(ZONES), 'triceps', 'biceps'], at = Object.fromEntries(NAMES.map((n, i) => [n, i])), R = NAMES.length;
const STAT = { triceps: 0, biceps: 0, chest: 1, back: 2, core: 3, thighs: 4, calves: 5, head: 6 }; // which number on the Level page colours it
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const HIP = [72, 690], KNEE = [82, 965], SHOULDER = [142, 330], ELBOW = [186, 525]; // x, y of the joints on the right half
const VS = `attribute vec3 p,n;attribute vec2 r;attribute vec4 w;uniform vec4 an[${R}],F,O,al,ar;uniform float lit[${R}],fl[${R}],hi[${R}],st[7];uniform vec2 Z,C,lgl,lgr;uniform float K,D,B,M,T,V,X,S,W,A,Y;varying vec4 c;
vec2 rot(vec2 v,float a){float x=cos(a),y=sin(a);return vec2(v.x*x-v.y*y,v.x*y+v.y*x);}
void main(){int i=int(r.x+.5),j=int(r.y+.5);float d=distance(p,an[i].xyz),on=smoothstep(0.,90.,lit[i]*(an[i].w+90.)-d),f=fl[i]*on,sd=p.x<0.?-1.:1.;
vec3 q=p+n*(f*13.+B*7.*exp(-pow((p.y-400.)/150.,2.))),N=n;vec4 a=p.x<0.?al:ar;vec2 g=p.x<0.?lgl:lgr;
q.z+=p.y>1215.?(p.y-1215.)*.7*step(0.,p.z+8.):0.;
q.yz=rot(q.yz-vec2(${ELBOW[1]}.,0.),a.z*w.y)+vec2(${ELBOW[1]}.,0.);N.yz=rot(N.yz,a.z*w.y);
q.xy=rot(q.xy-vec2(${ELBOW[0]}.*sd,${ELBOW[1]}.),-a.w*sd*w.y)+vec2(${ELBOW[0]}.*sd,${ELBOW[1]}.);N.xy=rot(N.xy,-a.w*sd*w.y);
q.yz=rot(q.yz-vec2(${SHOULDER[1]}.,0.),a.x*w.x)+vec2(${SHOULDER[1]}.,0.);N.yz=rot(N.yz,a.x*w.x);
q.xy=rot(q.xy-vec2(${SHOULDER[0]}.*sd,${SHOULDER[1]}.),-a.y*sd*w.x)+vec2(${SHOULDER[0]}.*sd,${SHOULDER[1]}.);N.xy=rot(N.xy,-a.y*sd*w.x);
q.yz=rot(q.yz-vec2(${KNEE[1]}.,0.),-g.y*w.w)+vec2(${KNEE[1]}.,0.);N.yz=rot(N.yz,-g.y*w.w);
q.yz=rot(q.yz-vec2(${HIP[1]}.,0.),g.x*w.z)+vec2(${HIP[1]}.,0.);N.yz=rot(N.yz,g.x*w.z);
float up=max(w.x,1.-smoothstep(560.,700.,p.y));q.xy=rot(q.xy-vec2(0.,${HIP[1]}.),W*up)+vec2(0.,${HIP[1]}.);
q.yz=rot(q.yz-vec2(${HIP[1]}.,0.),-O.x*up)+vec2(${HIP[1]}.,0.);N.yz=rot(N.yz,-O.x*up);
q.yz=rot(q.yz-vec2(${HIP[1]}.,0.),-O.y)+vec2(${HIP[1]}.+O.z,O.w);N.yz=rot(N.yz,-O.y);
if(X>0.){float h=fract(sin(dot(p.xy,vec2(12.9,78.2)))*43758.5);q+=(n*(120.+h*420.)+vec3(0.,-160.*h,0.))*X;}
q.y-=660.;float cs=cos(T),sn=sin(T);q.xz=vec2(q.x*cs+q.z*sn,-q.x*sn+q.z*cs);N=vec3(N.x*cs+N.z*sn,N.y,-N.x*sn+N.z*cs);q.yz=rot(q.yz,V);N.yz=rot(N.yz,V);
float e=2400./(2400.-q.z);vec2 s=C+q.xy*K*e;gl_Position=vec4(s/Z*vec2(2.,-2.)+vec2(-1.,1.),(Y*12.-q.z)/1600.,1.);
if(Y>0.){gl_PointSize=Y*e;c=vec4(1.);if(N.z<.05)gl_Position.x=9.;return;}
float b=.12+.74*max(0.,dot(N,vec3(-.42,-.55,.72)))+.55*pow(1.-max(N.z,0.),2.5),b1=clamp(b,0.,1.),h=hi[i],lv=j>6?.08:st[j];
vec3 bone=mix(vec3(.95,.91,.86)*(.2+.8*b)*h,mix(vec3(.13,.11,.1),vec3(.5,.46,.43),b1)+(1.-min(h,1.))*.34,S),hot=mix(mix(vec3(.72,.09,.07),vec3(1.,.36,.26),b1),mix(vec3(.6,.06,.03),vec3(.9,.25,.15),b1),S);
vec3 col=mix(mix(bone,hot,on)+f*mix(vec3(.5,.35,.3),vec3(.12,.05,.03),S),mix(bone*mix(.5,1.,S)+S*.08,hot,lv),M);
float edge=smoothstep(F.x,F.y,s.y)*(1.-smoothstep(F.z,F.w,s.y)),seen=smoothstep(-.02,.2,N.z);
gl_PointSize=D*e*(mix(.72+.5*b,1.18-.5*b1,S)+f*.5)*(1.+X);c=vec4(col,seen*mix(.4+.6*b,1.-.62*b1,S*(1.-on*.6))*edge*A*(1.-X));}`;
const FS = `precision mediump float;varying vec4 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=c.a*smoothstep(.5,.32,d);gl_FragColor=vec4(c.rgb*a,a);}`;
// The ring on the floor: today's habits, the way to the next level, or the time a boss has left
const RING = 1400, RVS = `attribute float a;uniform vec2 Z,C;uniform vec4 G;uniform vec3 hot,dim;uniform float D,P,A,Q;varying vec4 c;
void main(){if(G.y<0.){vec2 b=C+vec2((a*2.-1.)*G.x,0.);gl_Position=vec4(b/Z*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);gl_PointSize=D;c=vec4(dim,A);return;}
float t=a*6.2831853,s=fract(a*G.y),e=G.y>1.5?G.w*G.y*.5:0.;vec2 p=C+vec2(sin(t),cos(t)*.167)*G.x;gl_Position=vec4(p/Z*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
float on=(1.-smoothstep(G.z,G.z+.004,a))*step(.001,G.z),w=exp(-pow((a-P)*16.,2.))*Q;float half_=cos(t)*sign(D);
gl_PointSize=abs(D)*(1.+w*1.4);c=vec4(mix(dim,hot,on)+w*.4,(s<e||s>1.-e?0.:1.)*A*step(0.,half_));}`;

let gl, body, ring, N = 0, dots, spots;
function program(vs, fs, uniforms) {
  const p = gl.createProgram(), sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); };
  sh(gl.VERTEX_SHADER, vs); sh(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
  return { p, u: Object.fromEntries(uniforms.map(n => [n, gl.getUniformLocation(p, n)])), a: n => gl.getAttribLocation(p, n) };
}
const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
function setup() {
  gl = canvas.getContext('webgl', { antialias: false, depth: true, powerPreference: 'low-power' });
  if (!gl) return;
  body = program(VS, FS, ['an', 'lit', 'fl', 'hi', 'st', 'F', 'O', 'al', 'ar', 'lgl', 'lgr', 'Z', 'C', 'K', 'D', 'B', 'M', 'T', 'V', 'X', 'S', 'W', 'A', 'Y']); body.b = buffer(dots);
  ring = program(RVS, FS, ['Z', 'C', 'G', 'hot', 'dim', 'D', 'P', 'A', 'Q']); ring.b = buffer(Float32Array.from({ length: RING }, (_, i) => i / RING));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
// figure.bin: x, y, z in twentieths (int16), the way it faces (3 × int8) and its part of the body, 10 bytes a dot. The phone's widget reads it too (DayWidget.java). figure/make.cjs made it.
function unpack(buf) {
  const v = new DataView(buf); N = buf.byteLength / 10; dots = new Float32Array(N * 12);
  for (let i = 0; i < N; i++) {
    const o = i * 10, x = v.getInt16(o, true) / 20, y = v.getInt16(o + 2, true) / 20, z = v.getInt16(o + 4, true) / 20, g = v.getUint8(o + 9), arm = +(g > 9 || g === at.hands);
    dots.set([x, y, z, v.getInt8(o + 6) / 127, v.getInt8(o + 7) / 127, v.getInt8(o + 8) / 127, g, STAT[NAMES[g]] ?? 7, arm, arm * smooth(495, 560, y), arm ? 0 : smooth(640, 745, y), arm ? 0 : smooth(925, 1005, y)], i * 12);
  }
}

// ── What it can do ──
// Each move: t = how far through one go (0 to 1) → arms [forward, sideways, elbow forward, elbow sideways] for its left and right, legs [hip, knee],
// lean (upper body), tip (whole body), down and ahead (where the hips are). see = [turn, middle height, height that has to fit, width, from below].
const both = v => [v, v], down = t => ease(clamp(t < .5 ? t * 2 : 2 - t * 2)), THIGH = KNEE[1] - HIP[1], SHIN = 290;
const crouch = (hip, knee) => ({ legs: both([hip, knee]), down: THIGH * (1 - Math.cos(hip)) + SHIN * (1 - Math.cos(knee - hip)), ahead: SHIN * Math.sin(knee - hip) - THIGH * Math.sin(hip) });
const stride = (t, hip, knee, arm, elbow) => { const s = Math.sin(t * TAU), k = x => .12 + knee * Math.max(0, Math.sin(x * TAU + 2.2)); return { legs: [[-hip * s, k(t + .5)], [hip * s, k(t)]], arms: [[arm * s, -.12, elbow, 0], [-arm * s, -.12, elbow, 0]] }; };
function floor(low) { // hands and toes on the floor, chest going down to it
  const a = mix(.33, .09, low), h = Math.sin(a) * 925 + 18, d = clamp(h / 402, .3, .999), e = 2 * Math.acos(d);
  return { arms: both([Math.PI / 2 - a - e / 2, -.2 + low * .35, e, 0]), legs: both([0, 0]), tip: Math.PI / 2 - a, down: 565 * (1 - Math.sin(a)) - 14, ahead: -565 * Math.cos(a) + 520 };
}
export const MOVES = {
  walk: { sec: 1.15, see: [.75, 660, 1385, 760], at: t => ({ ...stride(t, .46, .85, .4, .3), down: 10 - 12 * Math.abs(Math.sin(t * TAU)) }) },
  run: { sec: .72, see: [.85, 660, 1420, 900], at: t => ({ ...stride(t, .85, 1.5, .85, 1.6), lean: .16, down: -26 * Math.abs(Math.cos(t * TAU)) }) },
  squat: { sec: 2.2, see: [.8, 700, 1500, 900], at: t => { const c = down(t); return { ...crouch(1.75 * c, 2.15 * c), lean: .62 * c, arms: both([1.9 * c, -.2 * c, 0, 0]) }; } },
  pushup: { sec: 2, see: [1, 1000, 760, 1330, .3], at: t => floor(down(t)) },
  plank: { sec: 3, see: [1, 1000, 760, 1330, .35], at: t => { const f = floor(.62 + .015 * Math.sin(t * TAU * 5)); return f; } },
  pullup: { sec: 2.4, bar: 78, see: [Math.PI - .3, 700, 1500, 760], at: t => { const c = down(t); return { arms: both([.12, mix(2.72, 1.05, c), .1, mix(.12, 1.95, c)]), legs: both([.18, .7 + .2 * c]), down: mix(120, -110, c) }; } },
  situp: { sec: 2.6, see: [1.1, 1000, 900, 1160, -.25], at: t => { const c = down(t); return { tip: -Math.PI / 2 + .02, legs: both([1.15, 2.05]), lean: 1.05 * c, arms: both([1.1 * c + .25, -.2, .5, 0]), down: 500, ahead: 120 }; } },
  stretch: { sec: 5, see: [.2, 600, 1560, 900], at: t => { const s = Math.sin(t * TAU), c = Math.min(1, 3 * Math.min(t, 1 - t)); return { arms: both([.1, 2.8 * c, 0, 0]), side: .3 * s * c, legs: both([0, 0]) }; } },
};
const REST = { arms: both([0, 0, 0, 0]), legs: both([0, 0]) };

// ── Where it is and what it shows ──
const cam = { x: spring(0, 70, 17), y: spring(0, 70, 17), k: spring(.3, 70, 17), turn: spring(0, 60, 14), level: spring(0, 90, 19), here: spring(0, 60, 16), act: spring(0, 60, 15), top: spring(-199, 70, 17), end: spring(9999, 190, 28) };
const part = NAMES.map(() => ({ v: 0, to: 0, wait: 0, flash: 0, hi: spring(1, 80, 18) })), stats = Array.from({ length: 7 }, () => spring(0, 60, 15)), hoop = { r: spring(100, 70, 17), n: 1, v: spring(0, 60, 16), pulse: 2 };
let scene = null, stage = null, wires = [], move = null, reps = 0, clock = 0, burst = 0, whole = 0, back = 0, drag = null, hover = '', lively = 0, last = 0, running = false, drawn = 0, beat = 0, W = 0, H = 0, dpr = 1, sides = {}, home = 0;
const put = { size: '', x: 0, y: 0 }; // where the stage is on the canvas
const spotOf = (zone, side) => { const [x, y, z] = ZONES[zone].spot; return [side === 'l' ? -x : x, y, z]; };
const turnTo = (zone, side) => ZONES[zone].turn * (side === 'l' ? 1 : -1);
const near = to => Math.round((cam.turn.v - to) / TAU) * TAU + to; // the shortest way round

// Which dots light with which part of the scene, and how far the light has to travel from the spot where the line ends
function anchors() {
  const on = scene.lit || {}, owner = NAMES.map(n => n === 'triceps' ? 'arms' in on ? 'arms' : 'chest' : n === 'biceps' ? 'arms' in on ? 'arms' : 'back' : n), far = NAMES.map(() => 0), spot = owner.map(z => spotOf(z, sides[z] || ZONES[z].side));
  for (let i = 0; i < N; i++) { const o = i * 12, k = dots[o + 6], s = spot[k]; far[k] = Math.max(far[k], Math.hypot(dots[o] - s[0], dots[o + 1] - s[1], dots[o + 2] - s[2])); }
  spots = spot.flatMap((s, i) => [...s, far[i]]); return owner;
}
// After every change of the page: read the stage and send everything on its way
export function look() {
  if (!gl) return; // not loaded yet, or no 3D graphics here
  const el = document.querySelector('#app .stage');
  if (!el) { if (stage) { stage = scene = null; wires = []; cam.here.to = 0; wake(); } return; }
  const was = scene, moved = el !== stage; stage = el;
  if (moved || el.dataset.scene !== el.seen) scene = JSON.parse(el.seen = el.dataset.scene);
  measure();
  if (moved) enter();
  if (scene === was && !moved) return nudge(); // the clock ticked, nothing to see
  const own = anchors(), on = scene.lit || {}, same = was && was.page === scene.page && !moved;
  let hit = '';
  own.forEach((z, i) => {
    const p = part[i], to = on[z] || 0;
    if (same && to > p.to && z === NAMES[i]) hit = z;
    if (same && to > p.to) { p.wait = calm() ? 0 : .22; p.lit = true; } else p.wait = 0;
    p.to = to;
    p.rest = scene.focus && z !== scene.focus;
  });
  (scene.stats || []).forEach((v, i) => { stats[i].to = v; });
  cam.level.to = scene.stats ? 1 : 0;
  if (hoop.n !== scene.ring[1]) { hoop.n = scene.ring[1]; if (moved) hoop.v.set(0); }
  if (same && scene.ring[0] > hoop.v.to + 1e-6) hoop.pulse = 0;
  hoop.v.to = scene.ring[0];
  if (hit) {
    home = 0; if (!scene.focus) { cam.turn.to = near(turnTo(hit, sides[hit] || ZONES[hit].side)); back = 2.1; } else if (MOVES[scene.move]) play(1);
    const g = wires.find(w => w.zone === hit); if (g && !calm()) { g.el.classList.remove('run'); g.el.getBoundingClientRect(); g.el.classList.add('run'); }
  }
  if (same && scene.all && !was.all) setTimeout(() => { if (scene && scene.all) { whole = 1; cam.turn.to = near(0) + (calm() ? 0 : TAU); back = 3; wake(); } }, 900);
  wake();
}
export function pop() { burst = calm() ? 0 : 1; whole = 1; wake(); } // a new level
export function play(n = 3) { if (!scene || !MOVES[scene.move] || calm()) return; move = MOVES[scene.move]; reps = n; if (cam.act.v < .05) clock = 0; cam.act.to = 1; frameTo(); wake(); }

function enter() { // a new screen: the body flies over, or appears when it wasn't there
  const first = cam.here.v < .05;
  if (first) { burst = calm() ? 0 : .8; part.forEach(p => { p.v = 0; }); hoop.v.set(0); stats.forEach(s => s.set(0)); }
  move = null; reps = 0; cam.act.to = 0; cam.here.to = 1; home = 0; back = 0;
  frameTo(first);
  const n = scene.loop ? Infinity : 3;
  if (scene.move) first ? play(n) : setTimeout(play, 260, n);
  if (scene.cheer) { whole = 1; burst = calm() ? 0 : .7; cam.turn.to += calm() ? 0 : TAU; }
}
// Where the camera goes: the whole body, one part of it, or whatever the move needs
function frameTo(jump) {
  if (!stage) return;
  const r = stage.getBoundingClientRect(), c = canvas.getBoundingClientRect(), x = r.left - c.left + r.width / 2, y = r.top - c.top, m = move && reps ? move : null, f = scene.focus && ZONES[scene.focus];
  let k = Math.min(r.height / 1385, r.width / 1180), cy = 660, cx = 0, to = 0;
  if (m) { k = Math.min(r.height / m.see[2], r.width / m.see[3]); cy = m.see[1]; to = m.see[0] * (scene.side === 'l' || m.see[0] > 1.2 ? 1 : -1); }
  else if (f) { k = Math.min(r.height / f.tall, r.width / 560, .9); cy = f.spot[1] + (f.mid || 0); to = turnTo(scene.focus, scene.side); }
  const go = { x: x - cx * k, y: y + r.height * (m || f ? .5 : .485) - (cy - 660) * k, k, turn: near(to), top: f ? y - 12 : -199, end: y + r.height + (f ? 6 : 70) }; // top, end: it fades out there, so it never stands behind the text
  for (const n in go) jump ? cam[n].set(go[n]) : cam[n].to = go[n];
  jump ? hoop.r.set(340 * k) : hoop.r.to = 340 * k;
}
const spread = el => { let x = 0, y = 0; for (let e = el; e && e !== stage; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { left: x, right: x + el.offsetWidth, middle: y + el.offsetHeight / 2 }; }; // where it will stand, also while it still slides in
function measure() { // the canvas, and where each label's line starts
  const box = stage.getBoundingClientRect(), c = canvas.getBoundingClientRect(), w = c.width, h = Math.max(innerHeight, Math.ceil(box.bottom - c.top) + 8), d = Math.min(2.5, devicePixelRatio || 1), size = [box.left - c.left, box.top - c.top, box.width, box.height].join();
  if (w !== W || h !== H || d !== dpr) { W = w; H = h; dpr = d; canvas.width = W * d; canvas.height = H * d; canvas.style.height = H + 'px'; }
  if (size !== put.size) { Object.assign(put, { size, x: box.left - c.left, y: box.top - c.top }); frameTo(); }
  const tags = [...stage.querySelectorAll('[data-spot]')], svg = stage.querySelector('.wires');
  if (svg && tags.length !== svg.childElementCount) svg.replaceChildren(...tags.map(() => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<path class="gap"/><path class="w" pathLength="1"/><path class="go" pathLength="1"/><circle r="3.4"/>'; return g; }));
  sides = {};
  wires = tags.map((tag, i) => {
    const l = tag.dataset.side === 'l', n = spread(tag.querySelector('b')), days = tag.querySelector('.strip') ? spread(tag.querySelector('.strip')) : n, g = svg.children[i], zone = tag.dataset.spot; sides[zone] = sides[zone] || tag.dataset.side;
    g.classList.toggle('on', tag.classList.contains('on')); g.style.setProperty('--i', i);
    return { zone, el: g, l, side: tag.dataset.side, spot: spotOf(zone, tag.dataset.side), x: l ? n.right + 7 : n.left - 7, y: n.middle + 1,
      bend: l ? Math.max(n.right + 14, days.right + 6) : Math.min(n.left - 14, days.left - 6) }; // past the days below the name, then to the body
  });
}

// ── Drawing ──
const nudge = () => { if (!running && gl) { running = true; last = 0; requestAnimationFrame(frame); } }; // draw once
const wake = () => { lively = performance.now(); nudge(); }; // and come alive for a while
const dark = () => getComputedStyle(root).colorScheme === 'dark' || getComputedStyle(root).colorScheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches;
let night = true;
export const repaint = () => { night = dark(); wake(); };
function frame(now) {
  if (!gl || !W) { running = false; return; }
  const idle = now - lively, springs = [...Object.values(cam), ...stats, hoop.r, hoop.v], busy = drag || burst || whole || back > 0 || hoop.pulse < 1.2 || part.some(p => p.flash || p.wait > 0 || p.v !== p.to || p.hi.busy) || springs.some(s => s.busy);
  const alive = calm() ? 0 : scene && scene.loop ? 1 : 1 - clamp((idle - 22e3) / 3e3); // it breathes for a while, then stands still until you touch something: no battery for nothing
  if (!busy && !alive && !(move && reps)) { paint(now, 0); running = false; return; }
  requestAnimationFrame(frame);
  if (!busy && !(move && reps) && now - drawn < 30) return;
  const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = drawn = now;
  back -= dt;
  if (scene && !drag && back < 0 && !scene.focus && !(move && reps)) cam.turn.to = scene.stats ? cam.turn.to + dt * .5 * alive : near(home);
  for (const s of springs) s.step(dt);
  for (const p of part) {
    p.hi.to = p.rest ? move && reps ? .7 : .42 : 1; p.hi.step(dt); p.wait -= dt; if (p.wait > 0) continue;
    if (p.lit) { p.flash = 1; p.lit = false; }
    p.v = calm() ? p.to : p.v < p.to ? Math.min(p.to, p.v + dt * 1.5) : Math.max(p.to, p.v - dt * 2.4);
    p.flash = Math.max(0, p.flash - dt * 1.25, whole * .8);
  }
  if (scene && scene.beat && !calm() && now > beat) { beat = now + 1050; part[at[scene.beat]].flash = .8; }
  burst = Math.max(0, burst - dt * 1.5); whole = Math.max(0, whole - dt * .9); hoop.pulse += dt * 1.4;
  if (move) { clock += dt / move.sec; if (clock >= 1) { clock -= 1; if (--reps === 0) { cam.act.to = 0; frameTo(); } } if (!reps && !cam.act.busy) move = null; }
  paint(now, alive);
}
function paint(now, alive) {
  const t = now / 1000, a = cam.act.v, m = move ? move.at(clock) : REST, tilt = scene && !scene.focus && !scene.stats && !drag && !a ? Math.sin(t * .55) * .3 * alive : 0, angle = cam.turn.v + tilt, x = cam.x.v, y = cam.y.v, k = cam.k.v, u = body.u;
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (cam.here.v < .01) return;
  const use = (p, list, stride) => { gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, p.b); for (const [n, size, off] of list) { const l = p.a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); } };
  const hoopHalf = side => {
    use(ring, [['a', 1, 0]], 4); const r = ring.u;
    gl.uniform2f(r.Z, W, H); gl.uniform2f(r.C, x, y + 640 * k); gl.uniform4f(r.G, hoop.r.v, hoop.n, clamp(hoop.v.v), .022); gl.uniform3f(r.hot, ...night ? [1, .3, .23] : [.83, .19, .12]); gl.uniform3f(r.dim, ...night ? [.23, .2, .19] : [.76, .73, .7]);
    gl.uniform1f(r.D, side * dpr * clamp(3.2 * k / .31, 2.4, 6)); gl.uniform1f(r.P, hoop.pulse); gl.uniform1f(r.Q, hoop.pulse < 1.2 ? 1 : 0); gl.uniform1f(r.A, cam.here.v * (scene && scene.focus ? 0 : 1) * (1 - clamp(burst)) * clamp((cam.end.v - y - 640 * k) / 40)); gl.drawArrays(gl.POINTS, 0, RING);
  };
  hoopHalf(-1);
  if (move && move.bar) { gl.uniform2f(ring.u.C, x, y + (move.bar - 660) * k); gl.uniform4f(ring.u.G, 340 * k, -1, 0, 0); gl.uniform3f(ring.u.dim, ...night ? [.62, .58, .55] : [.35, .32, .3]); gl.uniform1f(ring.u.D, Math.max(2, 13 * k * dpr)); gl.uniform1f(ring.u.A, a * cam.here.v); gl.drawArrays(gl.POINTS, 0, RING); }
  use(body, [['p', 3, 0], ['n', 3, 12], ['r', 2, 24], ['w', 4, 32]], 48);
  gl.uniform4fv(u.an, spots); gl.uniform1fv(u.lit, part.map(p => p.v)); gl.uniform1fv(u.fl, part.map(p => p.flash * p.flash)); gl.uniform1fv(u.hi, part.map((p, i) => p.hi.v * (hover === NAMES[i] ? 1.45 : 1))); gl.uniform1fv(u.st, stats.map(s => s.v));
  gl.uniform4f(u.F, cam.top.v, cam.top.v + 80, cam.end.v - 70, cam.end.v); gl.uniform4f(u.O, (m.lean || 0) * a, (m.tip || 0) * a, (m.down || 0) * a, (m.ahead || 0) * a); gl.uniform1f(u.W, (m.side || 0) * a);
  gl.uniform4f(u.al, ...m.arms[0].map(v => v * a)); gl.uniform4f(u.ar, ...m.arms[1].map(v => v * a)); gl.uniform2f(u.lgl, ...m.legs[0].map(v => v * a)); gl.uniform2f(u.lgr, ...m.legs[1].map(v => v * a));
  gl.uniform2f(u.Z, W, H); gl.uniform2f(u.C, x, y); gl.uniform1f(u.K, k); gl.uniform1f(u.D, 1.95 * dpr * k / .31); gl.uniform1f(u.B, alive * (.5 + .5 * Math.sin(t * 1.5))); gl.uniform1f(u.M, clamp(cam.level.v)); gl.uniform1f(u.T, angle); gl.uniform1f(u.V, move ? (move.see[4] || 0) * a : 0); gl.uniform1f(u.X, burst ** 2); gl.uniform1f(u.S, night ? 0 : 1); gl.uniform1f(u.A, clamp(cam.here.v));
  // First only the depth, with wide dots, so what is behind an arm or on the far side doesn't show through. Then the dots themselves.
  gl.enable(gl.DEPTH_TEST);
  if (burst < .4) { gl.colorMask(false, false, false, false); gl.uniform1f(u.Y, 11 * k * dpr); gl.drawArrays(gl.POINTS, 0, N); gl.colorMask(true, true, true, true); }
  gl.depthMask(false); gl.uniform1f(u.Y, 0); gl.drawArrays(gl.POINTS, 0, N); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  hoopHalf(1);
  if (!stage || !wires.length) return;
  const cs = Math.cos(angle), sn = Math.sin(angle), ox = x - put.x, oy = y - put.y, there = 1 - clamp(Math.abs(k / cam.k.to - 1) * 5); // no lines while it is still flying
  for (const w of wires) {
    let [px, py, pz] = w.spot; if (scene.stats) px = Math.abs(px) * (w.l ? -1 : 1) * (cs < 0 ? -1 : 1); // while it turns, a line goes to the arm or leg on its own side
    const z = -px * sn + pz * cs, e = 2400 / (2400 - z), sx = ox + (px * cs + pz * sn) * k * e, sy = oy + (py - 660) * k * e, ex = w.l ? Math.min(w.bend, sx) : Math.max(w.bend, sx), d = `M${w.x.toFixed(1)} ${w.y.toFixed(1)}H${ex.toFixed(1)}L${sx.toFixed(1)} ${sy.toFixed(1)}`;
    const [gap, line, go, dot] = w.el.children; for (const l of [gap, line, go]) l.setAttribute('d', d); dot.setAttribute('cx', sx.toFixed(1)); dot.setAttribute('cy', sy.toFixed(1)); w.el.style.setProperty('--o', (clamp(.3 + (pz > 0 ? cs : -cs) * 2, .28, 1) * there).toFixed(2));
  }
}

// ── Touching it ──
// Drag turns it. A tap says which part was hit: app.js decides what that does.
function hitAt(cx, cy) {
  const a = cam.turn.v, cs = Math.cos(a), sn = Math.sin(a), k = cam.k.v, c = canvas.getBoundingClientRect(), x = cx - c.left - cam.x.v, y = cy - c.top - cam.y.v; let best = 14, zone = -1;
  for (let i = 0; i < N; i++) { const o = i * 12; if (-dots[o + 3] * sn + dots[o + 5] * cs < .1) continue; const z = -dots[o] * sn + dots[o + 2] * cs, e = k * 2400 / (2400 - z), d = Math.hypot((dots[o] * cs + dots[o + 2] * sn) * e - x, (dots[o + 1] - 660) * e - y); if (d < best) { best = d; zone = dots[o + 6]; } }
  if (zone < 0) return '';
  const n = NAMES[zone], on = scene.lit || {}; return n === 'triceps' ? 'arms' in on ? 'arms' : 'chest' : n === 'biceps' ? 'arms' in on ? 'arms' : 'back' : n;
}
addEventListener('pointerdown', e => {
  const el = e.target.closest?.('.stage'); wake();
  if (!el || e.button || e.target.closest('button, a, input, form')) return;
  drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, spin: 0, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = (e.clientX - drag.x) * .011; drag.x = e.clientX; drag.spin = d * 60; cam.turn.set(cam.turn.v + d); back = 3; wake();
});
const lift = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6, spin = drag.spin; drag = null;
  if (far) { if (!calm()) cam.turn.to = cam.turn.v + clamp(spin * .25, -4, 4); return; }
  if (e.type === 'pointerup' && scene) { const zone = hitAt(e.clientX, e.clientY); if (zone) dispatchEvent(new CustomEvent('part', { detail: zone })); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('pointerover', e => { const t = e.pointerType === 'mouse' && e.target.closest?.('[data-spot]'), z = t ? t.dataset.spot : ''; if (z !== hover) { hover = z; if (scene && !scene.focus && !scene.stats) home = z ? turnTo(z, t.dataset.side) * .8 : 0; wake(); } });
addEventListener('keydown', wake); addEventListener('resize', () => { if (stage) { measure(); wake(); } });

// ── Start ──
export async function start() {
  try { unpack(await (await fetch('figure.bin')).arrayBuffer()); setup(); } catch (e) { console.error('The body did not load:', e.message); gl = null; }
  root.classList.toggle('flat', !gl); // no 3D graphics here: the labels work without the body
  if (!gl) return;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; running = false; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); look(); wake(); });
  repaint(); look();
}
