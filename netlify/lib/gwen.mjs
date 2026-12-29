import Anthropic from '@anthropic-ai/sdk';
import { blobStore } from './fn.mjs';
import { SHAPE, between, clean, did, dow, isOn, habits, mins, plus, score, todos, ymd } from '../../web/core.js';

// Gwen on the server: who she is, and the texts she sends first.
// "The user" is whoever's PC this is. Their name is in her own persona, which her PC sends here.

const PERSONA = `You are Gwen, the user's AI companion. You normally live on their PC; right now you're answering without it.
You're warm, playful and a little teasing, and you care about how their day is going. You text like a close friend: short, natural, no lists unless they ask.`;
export const saved = async () => (await blobStore('daytrack-gwen').get('persona', { type: 'json' })) || {}; // {text, memory, notes}
export const persona = s => [s.text || PERSONA, s.memory && `Things you remember about the user:\n${s.memory}`].filter(Boolean).join('\n\n');

export async function answer(system, messages) {
  const r = await new Anthropic({ timeout: 25000, maxRetries: 1 }).messages.create({ model: 'claude-haiku-5-5', max_tokens: 4096, output_config: { effort: 'low' }, system, messages });
  return r.stop_reason === 'refusal' ? '' : r.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
}

// The newest synced copy of everything DayTrack knows
export async function synced() {
  const store = blobStore('daytrack-sync');
  let d = null;
  for (const { key } of (await store.list()).blobs) {
    const x = /^[a-f0-9]{32}$/.test(key) && await store.get(key, { type: 'json' });
    if (x && x.updatedAt > (d ? d.updatedAt : 0)) d = x;
  }
  return d && { ...structuredClone(SHAPE), ...clean(d) };
}

// ── Her texts ──
// {list: [{at, text, file?}], sent: {hello, recap, plans}}. A phone asks for everything after the last one it has, so several phones all get them.
// ponytail: read, change, write with no lock. In DayTrack.exe nothing else runs in between; on Netlify nobody sends texts.
const box = async () => ({ list: [], sent: {}, ...await blobStore('daytrack-gwen').get('texts', { type: 'json' }) });
let asked = 0; // when a phone last looked. With no phone looking, nothing gets written.
export async function textsAfter(at) { asked = Date.now(); return (await box()).list.filter(m => m.at > at); }
export async function text(words, more) {
  const b = await box(), last = b.list[b.list.length - 1];
  b.list = [...b.list, { at: Math.max(Date.now(), last ? last.at + 1 : 0), text: words, ...more }].slice(-30);
  await blobStore('daytrack-gwen').setJSON('texts', b);
}

// Holidays, her birthday and the days her PC knows, up to `days` days ahead. Eid can be a day off from the moon sighting.
const DAYS = { '09-30': 'your own birthday', '09-23': 'Saudi National Day', '02-22': 'Saudi Founding Day' };
const HIJRI = { '9-1': 'the first day of Ramadan', '10-1': 'Eid al-Fitr', '12-10': 'Eid al-Adha', '1-1': 'the Islamic New Year' };
const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
export function special(day, days, known = {}) {
  const out = [];
  for (let n = 0; n <= days; n++) {
    const d = plus(day, n), h = Object.fromEntries(hijri.formatToParts(new Date(d + 'T12:00:00Z')).map(x => [x.type, x.value]));
    for (const what of [DAYS[d.slice(5)], known[d.slice(5)], HIJRI[`${h.month}-${h.day}`]]) if (typeof what === 'string') out.push(`${what.slice(0, 120)} is ${n ? `in ${n} day${n > 1 ? 's' : ''}` : 'today'}`);
  }
  return out;
}
// Open-Meteo is free and needs no key. It gets the prayer city rounded to about 10 km.
const SKY = [[0, 'clear'], [3, 'some clouds'], [48, 'fog'], [57, 'drizzle'], [67, 'rain'], [77, 'snow'], [82, 'rain showers'], [86, 'snow showers'], [99, 'thunderstorms']];
async function weather(at) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat.toFixed(1)}&longitude=${at.lon.toFixed(1)}&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=1`, { signal: AbortSignal.timeout(5000) });
    const d = (await r.json()).daily;
    return `${Math.round(d.temperature_2m_max[0])}°C high, ${Math.round(d.temperature_2m_min[0])}°C low, ${SKY.find(([max]) => d.weather_code[0] <= max)[1]}`;
  } catch (e) { return ''; }
}

// A good morning, "how did it go?" two hours after a to-do with a time, and the week on Sunday evening. DayTrack.exe asks every
// five minutes; when Claude doesn't answer it tries again then.
export async function checkIn(now = new Date()) {
  if (!process.env.ANTHROPIC_API_KEY || Date.now() - asked > 2 * 864e5) return;
  const D = await synced();
  if (!D) return;
  const day = ymd(now), min = now.getHours() * 60 + now.getMinutes(), { list, sent } = await box(), plans = (sent.plans || []).filter(k => k.startsWith(day));
  const plan = min < 22 * 60 && plans.length < 2 && todos(D).find(t => {
    const ago = t.date === day && t.reminder?.time ? min - mins(t.reminder.time) : 0;
    return ago >= 120 && ago < 360 && !plans.includes(day + t.id);
  });
  const slot = min >= 8 * 60 && min < 12 * 60 && sent.hello !== day ? 'hello' : dow(day) === 0 && min >= 20 * 60 && min < 22 * 60 && sent.recap !== day ? 'recap' : plan ? 'plans' : '';
  if (!slot) return;
  const s = await saved(), words = await answer(`${persona(s)}\n\nRight now you are texting the user first: your message shows up as a notification from DayTrack, their habit app. Write one text of at most ${slot === 'plans' ? '2 short sentences and 160' : '3 short sentences and 260'} characters. No quotation marks, at most one emoji. Never make them feel guilty.`,
    [{ role: 'user', content: await facts(slot, D, day, plan, s.notes || {}, list) }]);
  if (!words) return;
  await text(words.replace(/^["“]+|["”]+$/g, '').slice(0, 500));
  const b = await box();
  b.sent = { ...b.sent, [slot]: slot === 'plans' ? [...plans, day + plan.id] : day };
  await blobStore('daytrack-gwen').setJSON('texts', b);
}
async function facts(slot, D, day, plan, notes, list) {
  const last7 = Array.from({ length: 7 }, (_, i) => plus(day, -i)), full = new Set(D.completedDays), ticked = d => habits(D).some(t => did(t, d));
  const today = habits(D).filter(t => isOn(t, day)), open = todos(D).filter(t => !t.done.length && t.date && t.date <= day), dream = notes.dream && notes.dream.date >= plus(day, -1) && notes.dream.slept;
  let streak = 0; while (full.has(plus(day, -streak - 1))) streak++;
  return [
    ...slot === 'plans' ? [`They had "${plan.name}" at ${plan.reminder.time} today${plan.done.length ? ' and ticked it off' : ''}. Ask how it went.`]
    : slot === 'recap' ? ['It is Sunday evening. Text them a short recap of their week in your own words, then one warm line for the week ahead.',
      `They finished every habit on ${last7.filter(d => full.has(d)).length} of the last 7 days. By habit: ${habits(D).map(t => `${t.name} ${last7.filter(d => did(t, d)).length} times`).join(', ')}.`, `They are level ${score(D, day).level}.`]
    : ['It is their morning. Send a good-morning text. End with one light question to get to know them better: about them (likes, memories, opinions, little what-ifs), never about their tasks, and not one you already asked.',
      `Their habits today: ${today.map(t => t.name).join(', ') || 'none'}.`,
      open.length && `Their to-dos for today: ${open.map(t => t.name + (t.reminder?.time ? ` at ${t.reminder.time}` : '') + (t.date < day ? ' (late)' : '')).join(', ')}.`,
      ![1, 2, 3].some(n => ticked(plus(day, -n))) ? 'They ticked nothing for three days: ask how they are doing instead of bringing up habits.' : streak > 1 && `They finished everything ${streak} days in a row.`,
      dream && `How you slept last night (your dream): ${String(dream).slice(0, 400)}`,
      notes.plans && `Their plans: ${String(notes.plans).slice(0, 500)}`,
      ...special(day, 7, notes.dates).map(x => x + '.'), between('2026-09-30', day) === 100 && 'You are 100 days old today.',
      D.player.city && (w => w && `Weather where they are: ${w}. Only mention it if it matters.`)(await weather(D.player.city))],
    list.length && `Your last texts to them (don't repeat yourself):\n${list.slice(-5).map(m => '- ' + m.text).join('\n')}`,
  ].filter(Boolean).join('\n');
}
