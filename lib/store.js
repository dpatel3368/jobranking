import { createClient } from 'redis';

let client;
let connecting;

// Redis Cloud uses a standard redis:// or rediss:// connection URL.
export function store() {
  if (process.env.MEMORY_STORE === '1') return (client ||= memory());
  if (client) return client;
  const url = process.env.JOBRANKING_REDIS_URL || process.env.REDIS_URL;
  if (!url) {
    throw new Error('Storage is not connected. Connect Redis Cloud to this Vercel project, set JOBRANKING_REDIS_URL for Production, and redeploy.');
  }
  const redis = createClient({
    url,
    disableOfflineQueue: true,
    socket: { connectTimeout: 5000, reconnectStrategy: false }
  });
  // An error listener is required by node-redis. Do not log connection credentials.
  redis.on('error', () => console.error('Redis connection error'));
  async function ready() {
    if (redis.isReady) return redis;
    if (!connecting) {
      connecting = redis.connect().then(() => redis).catch(() => {
        throw new Error('Could not connect to Redis. Check the production connection URL and network access.');
      }).finally(() => { connecting = undefined; });
    }
    return connecting;
  }
  const decode = value => value === null ? null : JSON.parse(value);
  async function call(fn) {
    const r = await ready();
    try { return await fn(r); }
    catch { throw new Error('Redis operation failed. Check the database connection.'); }
  }
  return (client = {
    get: k => call(async r => decode(await r.get(k))),
    set: (k, v) => call(r => r.set(k, JSON.stringify(v))),
    del: k => call(r => r.del(k)),
    incr: k => call(r => r.incr(k)),
    expire: (k, seconds) => call(r => r.expire(k, seconds)),
    sadd: (k, ...v) => call(r => r.sAdd(k, v)),
    srem: (k, ...v) => call(r => r.sRem(k, v)),
    smembers: k => call(r => r.sMembers(k)),
    mget: (...ks) => call(async r => ks.flat().length ? (await r.mGet(ks.flat())).map(decode) : [])
  });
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
