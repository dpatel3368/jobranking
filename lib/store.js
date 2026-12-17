import { Redis } from '@upstash/redis';

let client;

// Upstash Redis, added from the Vercel Storage tab. Vercel sets one of these two pairs of variables.
export function store() {
  if (client) return client;
  if (process.env.MEMORY_STORE === '1') return (client = memory());
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error('Storage is not connected. In Vercel, open Storage, add Upstash for Redis and connect it to this project, then redeploy.');
  }
  return (client = new Redis({ url, token }));
}

// In-memory stand-in for local testing only (MEMORY_STORE=1).
function memory() {
  const m = new Map(), sets = new Map();
  const copy = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
  return {
    async get(k) { return m.has(k) ? copy(m.get(k)) : null; },
    async set(k, v) { m.set(k, copy(v)); return 'OK'; },
    async del(k) { return m.delete(k) ? 1 : 0; },
    async incr(k) { const n = (m.get(k) || 0) + 1; m.set(k, n); return n; },
    async expire() { return 1; },
    async sadd(k, ...v) { const s = sets.get(k) || new Set(); v.forEach(x => s.add(x)); sets.set(k, s); return v.length; },
    async srem(k, ...v) { const s = sets.get(k); v.forEach(x => s && s.delete(x)); return 1; },
    async smembers(k) { return [...(sets.get(k) || [])]; },
    async mget(...ks) { return ks.flat().map(k => (m.has(k) ? copy(m.get(k)) : null)); }
  };
}
