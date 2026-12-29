// Gwen: her brain on the PC, or Claude straight from this phone when the PC is off. Chat, voice and what she can do in the app.
import { D, N, EXE, api, bridge, link, pcUrl, place, read, request, save, write } from './store.js';
import { did, isOn, habits, newTask, nextPrayer, plus, prayers, clock, score, tick, todos, ymd } from './core.js';
import { T, isAr } from './i18n.js';

export let chat = read('dt_gwen_chat', []).filter(m => m && typeof m.content === 'string');
export const talk = { busy: false, voice: false, text: '', phase: '' }; // what the Gwen page shows
const show = () => document.dispatchEvent(new Event('gwen'));
export const cfg = () => ({ key: '', pc: '', ...read('dt_gwen_cfg', {}) });
export const setCfg = o => write('dt_gwen_cfg', { ...cfg(), ...o });

let backup;
function saveChat() {
  chat = chat.slice(-60); write('dt_gwen_chat', chat);
  clearTimeout(backup); // the words also go to the PC, for its nightly backup
  if (link.code) backup = setTimeout(() => api('sync', { body: { code: link.code, chat: chat.map(({ role, content }) => ({ role, content })) } }).catch(() => {}), 20000);
}
export function clearChat() { chat = []; saveChat(); show(); }

// ── What she knows about the day ──
function context() {
  const now = new Date(), day = ymd(now), L = habits(D), here = place(), s = score(D, day);
  const week = t => Array.from({ length: 7 }, (_, i) => plus(day, i - 7)).filter(d => did(t, d)).length;
  const habit = t => `- ${t.name}: ${did(t, day) ? 'done today' : !isOn(t, day) ? 'day off' : t.count ? `${(t.counts || {})[day] || 0} of ${t.count.target} ${t.count.unit || ''} so far` : 'still open today'}, ${week(t)} of the last 7 days`;
  const open = todos(D).filter(t => !t.done.length);
  return [
    `Right now it is ${now.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. The user is texting you from DayTrack, their habit and to-do app. Keep replies short, like texts.`,
    isAr() ? 'The app is set to Arabic: answer in the language of their last message.' : '',
    `Their habits:\n${L.map(habit).join('\n') || '- none yet'}`,
    `Their to-dos:\n${open.map(t => `- ${t.name}${t.date ? ` on ${t.date}` : ''}${t.reminder?.time ? ` at ${t.reminder.time}` : ''}`).join('\n') || '- none'}`,
    `They are level ${s.level} with ${s.xp} XP.`,
    here ? `Prayer times today: ${prayers(day, here.lat, here.lon).map(p => `${p.name} ${clock(p.min)}`).join(', ')}. The next one is ${nextPrayer(here, now).name}. Never plan anything in the 20 minutes after a prayer time.` : '',
    `You can do three things in the app. Put each on a line of its own; the app does it and hides the line. Only do them when asked, or when they tell you they did something.
ADD: <short name> | <YYYY-MM-DD, or "every day", or empty> | <HH:MM, or empty> | <minutes to remind before, or empty>
DONE: <a habit or to-do from the lists above, by its exact name>
SHOW: <a habit from the list above, by its exact name>, to put it in the chat when you talk about how it's going`,
  ].filter(Boolean).join('\n\n');
}

// Does what her lines ask and takes them out of the text. Lines from her older self (songs, outfits, selfies) are only taken out.
function act(text) {
  const day = ymd(new Date()), ids = [], find = n => D.tasks.find(t => t.name.toLowerCase() === n.trim().toLowerCase());
  let touched = false;
  const clean = text.replace(/^[ \t*-]*(ADD|ADD_TASK|DONE|SHOW|ADD_ITEM|MUSIC|SELFIE|OUTFIT)\b:?[ \t]*(.*)$/gm, (_, what, rest) => {
    if (what === 'ADD' || what === 'ADD_TASK') {
      const [name, date = '', time = '', before = ''] = rest.split('|').map(x => x.trim());
      if (!name) return '';
      const at = /^\d{1,2}:\d{2}$/.test(time) ? time.padStart(5, '0') : null, daily = /every ?day|daily/i.test(date);
      const t = newTask({ name: name.slice(0, 80), recurring: daily, date: /^\d{4}-\d\d-\d\d$/.test(date) ? date : at && !daily ? day : null, reminder: at ? { type: 'time', time: at, ...(+before > 0 ? { before: +before } : {}) } : null });
      D.tasks.push(t); ids.push(t.id); touched = true;
    } else if (what === 'DONE' || what === 'SHOW') {
      const t = find(rest);
      if (t) { if (what === 'DONE' && !did(t, day)) { tick(D, t, day, true); touched = true; } if (!ids.includes(t.id)) ids.push(t.id); }
    }
    return '';
  }).replace(/\n{3,}/g, '\n\n').trim();
  if (touched) save();
  return { clean, ids };
}

// ── Her brain ──
let kit = read('dt_gwen_kit', null); // her persona and the Claude key, so she answers with the PC off
export const hasKit = () => !!(kit && kit.apiKey);
const PERSONA = `You are Gwen, the user's AI companion. You normally live on their PC; right now you're answering from their phone.
You're warm, playful and a little teasing, and you care about how their day is going. You text like a close friend: short, natural, no lists unless they ask.`;
export function setClaudeKey(k) {
  if (!/^sk-ant-/.test(k)) return false;
  kit = { apiKey: k, system: (kit && kit.system) || PERSONA, at: 0 }; // at 0: still take her real persona from the PC when it's on
  return write('dt_gwen_kit', kit);
}
async function pullKit() {
  if (!N || !cfg().key || (kit && Date.now() - kit.at < 36e5)) return;
  const r = await api('gwen', { body: { key: cfg().key, kit: true }, ms: 10000 }), j = r.ok ? await r.json() : {};
  if (j.apiKey) { kit = { apiKey: j.apiKey, system: j.system || PERSONA, at: Date.now() }; write('dt_gwen_kit', kit); }
}
async function pcAlive() {
  if (!EXE && !pcUrl()) return false;
  try { return (await request(bridge() + '/daytrack/ping', null, 4000)).ok; } catch (e) { return false; }
}
async function claude(messages, system) {
  const r = await request('https://api.anthropic.com/v1/messages', null, 45000, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': kit.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 4096, output_config: { effort: 'low' }, system: `${kit.system}\n\n${system}`, messages }),
  });
  if (r.status === 401) { kit = null; localStorage.removeItem('dt_gwen_kit'); throw new Error(T('The Claude key stopped working. Paste a new one in Settings.')); }
  if (r.status === 429 || r.status === 529) throw new Error(T('Claude is busy. Try again in a minute.'));
  if (!r.ok) throw new Error(T('Claude had a problem ({0}).', r.status));
  const j = await r.json(), text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  return { text: j.stop_reason === 'refusal' || !text ? T('I can\'t answer that one.') : text };
}
async function think() {
  const system = context(), key = cfg().key;
  const messages = chat.filter(m => !m.error && m.content.trim()).slice(-16).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (N && hasKit()) return claude(messages, system);
  const body = { key, messages, context: system, sync: link.code || undefined };
  if (key && await pcAlive()) {
    const r = await request(bridge() + '/daytrack/chat', body, 90000).catch(() => null), j = r && r.ok ? await r.json() : {};
    if (j.text) return { text: j.text, did: j.did };
  }
  if (hasKit()) return claude(messages, system);
  const r = await api('gwen', { body, ms: 60000 }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || T('Gwen can\'t answer right now.'));
  return j;
}
export async function ask(text) {
  text = text.trim();
  if (!text || talk.busy) return null;
  chat.push({ role: 'user', content: text }); talk.busy = true; saveChat(); show();
  let out;
  try {
    const r = await think(), { clean, ids } = act(r.text);
    out = { role: 'assistant', content: clean || T('Done.'), ...(ids.length ? { show: ids } : {}), ...(Array.isArray(r.did) && r.did.length ? { did: r.did.slice(0, 5).map(x => String(x).slice(0, 120)) } : {}) };
  } catch (e) {
    const net = e instanceof TypeError || e.name === 'TimeoutError' || e.message === 'No PC address';
    out = { role: 'assistant', error: true, content: !net ? e.message : !navigator.onLine ? T('You\'re offline. Gwen needs the internet.') : N && !hasKit() ? T('Gwen can\'t reach your PC. Add a Claude key in Settings and she answers without it.') : T('Gwen can\'t answer right now.') };
  }
  talk.busy = false; chat.push(out); saveChat(); show();
  return out;
}
// ── Texts she sends first ──
// They wait on the PC. The phone app looks every 15 minutes while this page is closed, so it has to know where, and after which one.
export function tellPhone() {
  if (!cfg().after) setCfg({ after: Date.now() });
  if (N) N.setServer(pcUrl() ? pcUrl() + '/dt' : '', cfg().key, String(cfg().after));
}
export async function pullTexts() {
  if (!N || !cfg().key || !pcUrl()) return;
  try {
    await pullKit();
    const r = await api('gwen', { body: { key: cfg().key, after: cfg().after }, ms: 10000 }), { messages = [] } = await r.json(), fresh = messages.filter(m => m.at > cfg().after);
    if (!fresh.length) return;
    chat.push(...fresh.map(m => ({ role: 'assistant', content: String(m.text), ...(m.file ? { file: m.file } : {}) })));
    setCfg({ after: fresh[fresh.length - 1].at }); tellPhone(); saveChat(); show();
  } catch (e) { /* the PC is off */ }
}
export const fileUrl = f => `${pcUrl()}/dt/.netlify/functions/pc?file=${f.id}`; // "send this to my phone"

// ── Voice: you talk, she talks. You type, she types. ──
const SR = !EXE && !N && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canTalk = N ? N.hasSpeech() : !!SR;
let stopListening = () => {}, audio = null, spoken = null;
function listen() {
  return new Promise(done => {
    let heard = '', over = false;
    const end = v => { if (!over) { over = true; stopListening = () => {}; done(v); } }, partial = t => { talk.text = t; show(); };
    const lang = isAr() ? 'ar-SA' : 'en-US';
    if (N) {
      stopListening = () => { N.cancelListening(); end(''); };
      window.dt.speech = (kind, data) => {
        if (kind === 'partial') partial(data);
        else if (kind === 'final') { heard = data; partial(data); }
        else if (kind === 'error' && data === 'not-allowed') end(null);
        else if (kind === 'end') end(heard.trim());
      };
      N.listen(true, lang); return;
    }
    const r = new SR(); r.interimResults = true; r.lang = lang;
    stopListening = () => { r.abort(); end(''); };
    r.onresult = e => { const x = [...e.results].map(x => x[0].transcript).join(''); partial(x); if (e.results[e.results.length - 1].isFinal) heard = x; };
    r.onerror = e => { if (/not-allowed/.test(e.error)) end(null); };
    r.onend = () => end(heard.trim());
    r.start();
  });
}
// Her own voice from the PC when it's on, the phone's voice when it isn't
async function speak(text) {
  const say = text.replace(/\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!say) return;
  if (cfg().key && await pcAlive()) {
    try {
      const r = await request(bridge() + '/daytrack/speak', { key: cfg().key, text }, 30000);
      if (r.ok && talk.voice) {
        audio = new Audio(URL.createObjectURL(await r.blob()));
        return await new Promise((ok, no) => { audio.onended = audio.onpause = ok; audio.onerror = no; audio.play().catch(no); });
      }
    } catch (e) { console.warn('Her PC voice', e); }
  }
  if (!talk.voice) return;
  const time = new Promise(ok => setTimeout(ok, 4000 + say.length * 120)); // some voices never say they finished
  if (N) return Promise.race([time, new Promise(ok => { spoken = window.dt.spoken = ok; N.speak(say, isAr() ? 'ar' : 'en'); })]);
  if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(say); return Promise.race([time, new Promise(ok => { u.onend = u.onerror = ok; speechSynthesis.speak(u); })]); }
}
// One tap on the mic, or "Hey Gwen": talk back and forth until you go quiet. Returns false when the microphone isn't allowed.
export async function converse(woken = false) {
  if (talk.voice) return hangUp();
  talk.voice = true;
  let quiet = 0, allowed = true;
  while (talk.voice) {
    talk.phase = 'listen'; talk.text = ''; show();
    const said = await listen();
    if (!talk.voice) break;
    if (said === null) { allowed = false; break; }
    if (!said) { if (++quiet > (woken ? 2 : 1)) break; continue; }
    quiet = 0; talk.phase = 'think'; show();
    const out = await ask(said);
    if (!talk.voice) break;
    talk.phase = 'speak'; show();
    if (out) await speak(out.content);
  }
  hangUp();
  if (woken && N) N.wakeDone();
  return allowed;
}
export function hangUp() {
  talk.voice = false; talk.phase = talk.text = '';
  stopListening(); if (audio) audio.pause(); if (N) N.hush(); else if (window.speechSynthesis) speechSynthesis.cancel();
  if (spoken) spoken(); audio = spoken = null; show();
}
