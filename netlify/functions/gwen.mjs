import { blobStore, json, keyOk, lambda } from '../lib/fn.mjs';
import { answer, persona, saved, textsAfter } from '../lib/gwen.mjs';

// Gwen for the apps: what a phone needs to answer by itself, the texts she sent first, and answers when her PC side doesn't run.
// Her PC sends her persona, what she remembers and her notes here every hour: {key, persona, memory, notes: {dream, plans, dates}}.
const handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' });
  let body;
  try { body = JSON.parse(event.body) || {}; } catch (e) { return json(400, { error: 'Bad request' }); }
  if (!keyOk(body.key)) return json(401, { error: 'Wrong Gwen key' });
  const cloud = process.env.ANTHROPIC_API_KEY;

  if (typeof body.persona === 'string') {
    const notes = body.notes && typeof body.notes === 'object' && JSON.stringify(body.notes).length < 50000 ? body.notes : (await saved()).notes;
    await blobStore('daytrack-gwen').setJSON('persona', { text: body.persona.slice(0, 20000), memory: String(body.memory || '').slice(0, 20000), notes: notes || {}, updatedAt: Date.now() });
    return json(200, { ok: true });
  }
  // Only DayTrack.exe hands out the Claude key, over Tailscale and with her key. The website never does.
  if (body.kit) return process.env.DT_GWEN_DIR && cloud ? json(200, { apiKey: cloud, system: persona(await saved()) }) : json(404, { error: 'Not available here' });
  if (Number.isFinite(body.after)) return json(200, { messages: await textsAfter(body.after) });

  if (!cloud) return json(503, { error: 'There is no Claude key on the PC yet' });
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-16).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json(400, { error: 'Nothing to answer' });
  try {
    return json(200, { text: await answer(`${persona(await saved())}\n\n${String(body.context || '').slice(0, 8000)}`, messages) || 'I can\'t answer that one.' });
  } catch (e) {
    console.error('Gwen:', e.status, e.message);
    return json(502, { error: e.status === 401 ? 'The Claude key on the PC is wrong' : e.status === 429 || e.status === 529 ? 'Claude is busy. Try again in a minute.' : 'Gwen can\'t answer right now.' });
  }
};
export default lambda(handler);
