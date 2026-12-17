import { randomBytes } from 'node:crypto';
import { store } from '../lib/store.js';
import { key, send, isAdmin, okId, str, body, guard } from '../lib/util.js';

// Everything on the admin page: list submissions and personal links, make or remove links,
// delete submissions. Every call needs the admin password in the x-admin-key header.
export default guard(async (req, res) => {
  if (!process.env.ADMIN_PASSWORD) return send(res, 500, { error: 'ADMIN_PASSWORD is not set. Add it in Vercel under Settings, Environment Variables, then redeploy.' });
  if (!isAdmin(req)) return send(res, 401, { error: 'Wrong password.' });
  const db = store();

  if (req.method === 'GET') {
    const ids = await db.smembers(key('resps'));
    const docs = ids.length ? await db.mget(...ids.map(i => key('resp', i))) : [];
    const responses = docs.filter(Boolean).sort((a, b) => (b.at || 0) - (a.at || 0));
    const ts = await db.smembers(key('links'));
    const links = ts.length ? await db.mget(...ts.map(t => key('link', t))) : [];
    const done = new Set(responses.map(r => r.id));
    return send(res, 200, {
      responses,
      links: links.map((l, i) => (l ? { t: ts[i], name: l.name, created: l.created, submitted: done.has('t_' + ts[i]) } : null))
        .filter(Boolean).sort((a, b) => (a.created || 0) - (b.created || 0))
    });
  }

  if (req.method !== 'POST') return send(res, 405, { error: 'Use GET or POST.' });
  const b = body(req);

  if (b.action === 'link') {
    const name = str(b.name, 120).trim();
    if (!name) return send(res, 400, { error: 'Add a name for the link.' });
    const t = randomBytes(12).toString('base64url');
    await db.set(key('link', t), { name, created: Date.now() });
    await db.sadd(key('links'), t);
    return send(res, 200, { ok: true, t });
  }
  if (b.action === 'unlink') {
    if (!okId(b.t)) return send(res, 400, { error: 'Unknown link.' });
    await db.del(key('link', b.t));
    await db.srem(key('links'), b.t);
    return send(res, 200, { ok: true });
  }
  if (b.action === 'delete') {
    if (typeof b.id !== 'string' || !/^[at]_[A-Za-z0-9_-]{12,64}$/.test(b.id)) return send(res, 400, { error: 'Unknown submission.' });
    await db.del(key('resp', b.id));
    await db.srem(key('resps'), b.id);
    return send(res, 200, { ok: true });
  }
  send(res, 400, { error: 'Unknown action.' });
});
