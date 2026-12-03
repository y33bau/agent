const ALLOWED = 'https://y33bau.github.io';
export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED,
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization,Content-Type,X-Service-Key',
      'Cache-Control': 'no-store',
      Vary: 'Origin'
    };
    const reply = (data, status = 200) => Response.json(data, { status, headers: cors });
    if (req.headers.get('Origin') !== ALLOWED) return reply({ error: 'Origin denied' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.SYNC_ACCESS_TOKEN || env.SYNC_ACCESS_TOKEN.length < 24) return reply({ error: 'Not configured' }, 503);
    const supplied = req.headers.get('X-Service-Key') || '';
    const equal = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(supplied)),
      expected = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.SYNC_ACCESS_TOKEN));
    let mismatch = 0;
    for (let i = 0; i < 32; i++) mismatch |= new Uint8Array(equal)[i] ^ new Uint8Array(expected)[i];
    if (mismatch) return reply({ error: 'Unauthorized service' }, 401);
    const app = new URL(req.url).pathname.match(/^\/v1\/(adhd|agent)$/)?.[1];
    if (!app) return reply({ error: 'Not found' }, 404);
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!/^[a-f0-9]{64}$/.test(token)) return reply({ error: 'Invalid pairing code' }, 401);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const id = env.VAULTS.idFromName(
      app + ':' + Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('')
    );
    if (!['GET', 'PUT'].includes(req.method)) return reply({ error: 'Method not allowed' }, 405);
    if (req.method === 'PUT' && Number(req.headers.get('Content-Length') || 0) > 2200000)
      return reply({ error: 'Too large' }, 413);
    const result = await env.VAULTS.get(id).fetch(req);
    return new Response(result.body, {
      status: result.status,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
};
export class SyncVault {
  constructor(ctx) {
    this.ctx = ctx;
  }
  async fetch(req) {
    if (req.method === 'GET')
      return Response.json((await this.ctx.storage.get('snapshot')) || { revision: 0, envelope: null });
    let raw = await req.text();
    if (raw.length > 2200000) return Response.json({ error: 'Too large' }, { status: 413 });
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400 });
    }
    if (
      !Number.isSafeInteger(data.revision) ||
      data.revision < 0 ||
      typeof data.envelope?.cipher !== 'string' ||
      typeof data.envelope?.iv !== 'string' ||
      !/^[A-Za-z0-9+/=]+$/.test(data.envelope.cipher) ||
      data.envelope.iv.length !== 16
    )
      return Response.json({ error: 'Invalid snapshot' }, { status: 400 });
    return this.ctx.storage.transaction(async tx => {
      const old = (await tx.get('snapshot')) || { revision: 0, envelope: null };
      if (old.revision !== data.revision) return Response.json(old, { status: 409 });
      const next = { revision: old.revision + 1, envelope: data.envelope, updatedAt: Date.now() };
      if (old.envelope) await tx.put('previous', old);
      await tx.put('snapshot', next);
      return Response.json({ revision: next.revision, updatedAt: next.updatedAt });
    });
  }
}
