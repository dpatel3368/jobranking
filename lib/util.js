import { createHash, timingSafeEqual } from 'node:crypto';

// Every key is prefixed with the form id, so one storage can hold several customers' forms later.
export const FORM = process.env.FORM_ID || 'halfmoon-plumbing';
export const key = (...parts) => [FORM, ...parts].join(':');

export function send(res, code, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(code).json(body);
}

export function isAdmin(req) {
  const want = process.env.ADMIN_PASSWORD || '';
  if (!want) return false;
  const got = String(req.headers['x-admin-key'] || '');
  const a = createHash('sha256').update(want).digest();
  const b = createHash('sha256').update(got).digest();
  return timingSafeEqual(a, b);
}

export const clientIp = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
export const okId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{12,64}$/.test(s);
export const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
export const num = v => (Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : 0);

export function body(req) {
  const b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string') { try { return JSON.parse(b); } catch { return {}; } }
  return {};
}

export function guard(fn) {
  return async (req, res) => {
    try { await fn(req, res); }
    catch (e) { console.error(e); send(res, 500, { error: e.message || 'Something went wrong.' }); }
  };
}
