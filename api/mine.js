import { store } from '../lib/store.js';
import { key, send, okId, guard } from '../lib/util.js';

// Gives a person back their own last submission (and the name on their personal link),
// so the form opens with what they already sent.
export default guard(async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'Use GET.' });
  const { t, id } = req.query || {};
  const db = store();
  if (t) {
    if (!okId(t)) return send(res, 400, { error: 'This personal link is not valid.' });
    const link = await db.get(key('link', t));
    if (!link) return send(res, 404, { error: 'This personal link no longer works. Ask your ProBook contact for a new one.' });
    const response = await db.get(key('resp', 't_' + t));
    return send(res, 200, { link: { name: link.name }, response });
  }
  if (!okId(id)) return send(res, 200, { link: null, response: null });
  const response = await db.get(key('resp', 'a_' + id));
  send(res, 200, { link: null, response });
});
