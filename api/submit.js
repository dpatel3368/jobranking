import { store } from '../lib/store.js';
import { key, send, clientIp, okId, str, num, body, guard } from '../lib/util.js';

const MAX_ITEMS = 200;

// Saves one person's answers. A personal link (t) or a random id kept in their browser (id)
// decides which record is theirs, so submitting again updates it instead of adding a new one.
export default guard(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const b = body(req);
  if (JSON.stringify(b).length > 200000) return send(res, 413, { error: 'That submission is too large.' });
  if (b.website) return send(res, 200, { ok: true }); // hidden field only bots fill in

  const db = store();
  const rk = key('rate', clientIp(req));
  const hits = await db.incr(rk);
  if (hits === 1) await db.expire(rk, 3600);
  if (hits > 30) return send(res, 429, { error: 'Too many submissions from this network. Try again in an hour.' });

  let id, link = null;
  if (b.t) {
    if (!okId(b.t)) return send(res, 400, { error: 'This personal link is not valid.' });
    link = await db.get(key('link', b.t));
    if (!link) return send(res, 404, { error: 'This personal link no longer works. Ask your ProBook contact for a new one.' });
    id = 't_' + b.t;
  } else {
    if (!okId(b.id)) return send(res, 400, { error: 'Missing submission id.' });
    id = 'a_' + b.id;
  }

  const name = str(b.name, 120).trim() || (link ? link.name : '');
  if (!name) return send(res, 400, { error: 'Add your name.' });
  const order = (Array.isArray(b.order) ? b.order : []).filter(x => typeof x === 'string' && x.length <= 40).slice(0, MAX_ITEMS);
  if (!order.length) return send(res, 400, { error: 'Missing ranking.' });

  const notes = {};
  if (b.notes && typeof b.notes === 'object') {
    Object.keys(b.notes).slice(0, MAX_ITEMS).forEach(k => { const v = str(b.notes[k], 2000).trim(); if (v && k.length <= 40) notes[k] = v; });
  }
  const r = b.review && typeof b.review === 'object' ? b.review : {};
  const prev = await db.get(key('resp', id));
  const now = Date.now();
  const doc = {
    id, at: now, firstAt: (prev && prev.firstAt) || now, submits: ((prev && prev.submits) || 0) + 1,
    variant: str(b.variant, 10),
    name, linkName: link ? link.name : '', viaLink: !!link,
    agree: ['yes', 'partly', 'no'].includes(b.agree) ? b.agree : '',
    agreeWhy: str(b.agreeWhy, 2000).trim(),
    overall: str(b.overall, 5000).trim(),
    confirmed: b.confirmed === true,
    order, notes,
    movedKeys: (Array.isArray(b.movedKeys) ? b.movedKeys : []).filter(x => typeof x === 'string' && x.length <= 40).slice(0, MAX_ITEMS),
    review: {
      rowsYouMoved: num(r.rowsYouMoved), rowsInNewPlace: num(r.rowsInNewPlace),
      moveActions: num(r.moveActions), activeSec: num(r.activeSec), notesAdded: num(r.notesAdded)
    },
    items: (Array.isArray(b.items) ? b.items : []).slice(0, MAX_ITEMS).map(it => ({
      rank: num(it && it.rank), current: num(it && it.current),
      jt: str(it && it.jt, 120), tag: str(it && it.tag, 120), note: str(it && it.note, 2000)
    }))
  };
  await db.set(key('resp', id), doc);
  await db.sadd(key('resps'), id);
  send(res, 200, { ok: true, at: now });
});
