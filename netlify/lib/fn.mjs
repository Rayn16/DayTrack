import { getStore } from '@netlify/blobs';

// Runs an (event) => { statusCode, headers, body } handler the way Netlify and DayTrack.exe call it: Request in, Response out
export const lambda = handler => async req => {
  const r = (await handler({
    httpMethod: req.method,
    queryStringParameters: Object.fromEntries(new URL(req.url).searchParams),
    body: req.method === 'GET' || req.method === 'HEAD' ? null : await req.text(),
  })) || {};
  return new Response(r.body ?? null, { status: r.statusCode || 200, headers: r.headers });
};
export const json = (statusCode, d) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(d) });

// Gwen's key, from Documents\Gwen\daytrack.json on the PC
export const keyOk = k => !!process.env.GWEN_KEY && k === process.env.GWEN_KEY;

// DayTrack.exe keeps the data in files on the PC. On Netlify it's in Blobs, with strong reads where the platform has them.
export const blobStore = name => {
  if (globalThis.dtStore) return globalThis.dtStore(name);
  let ctx = {};
  try { ctx = JSON.parse(Buffer.from(globalThis.netlifyBlobsContext || process.env.NETLIFY_BLOBS_CONTEXT || '', 'base64').toString()); } catch (e) { /* not on Netlify */ }
  return getStore({ name, consistency: ctx.uncachedEdgeURL ? 'strong' : 'eventual' });
};
