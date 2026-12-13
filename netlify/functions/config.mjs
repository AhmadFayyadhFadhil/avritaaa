import { getStore } from '@netlify/blobs';

const STORE_NAME = 'avrita-birthday-data';
const CONFIG_KEY = 'master-config';
const REPLIES_KEY = 'alvrita-replies';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

export default async (req) => {
  try {
    const store = getStore(STORE_NAME);

    if (req.method === 'GET') {
      const [config, replies] = await Promise.all([
        store.get(CONFIG_KEY, { type: 'json' }),
        store.get(REPLIES_KEY, { type: 'json' })
      ]);
      return jsonResponse({
        ok: true,
        config: config || null,
        replies: Array.isArray(replies) ? replies : []
      });
    }

    if (req.method === 'POST') {
      const body = await req.json();
      const action = body?.action;

      if (action === 'saveConfig') {
        const existing = (await store.get(CONFIG_KEY, { type: 'json' })) || {};
        const expectedPin = existing.adminPin || '1234';
        if (body.pin !== expectedPin && body.config?.adminPin !== expectedPin && expectedPin !== '1234' && body.pin !== expectedPin) {
          return jsonResponse({ ok: false, error: 'PIN salah' }, 403);
        }
        await store.setJSON(CONFIG_KEY, body.config || {});
        return jsonResponse({ ok: true });
      }

      if (action === 'addLovePhoto') {
        const existing = (await store.get(CONFIG_KEY, { type: 'json' })) || {};
        const lovePhotos = Array.isArray(existing.lovePhotos) ? existing.lovePhotos : [];
        if (body.photo && body.photo.src) {
          lovePhotos.unshift({
            src: String(body.photo.src),
            caption: String(body.photo.caption || 'Selfie Love')
          });
          existing.lovePhotos = lovePhotos.slice(0, 24);
          await store.setJSON(CONFIG_KEY, existing);
        }
        return jsonResponse({ ok: true, lovePhotos: existing.lovePhotos || [] });
      }

      if (action === 'addReply') {
        const replies = (await store.get(REPLIES_KEY, { type: 'json' })) || [];
        const text = String(body.reply || '').trim().slice(0, 160);
        if (text) {
          replies.push(text);
          await store.setJSON(REPLIES_KEY, replies.slice(-30));
        }
        return jsonResponse({ ok: true, replies });
      }

      if (action === 'resetConfig') {
        const existing = (await store.get(CONFIG_KEY, { type: 'json' })) || {};
        const expectedPin = existing.adminPin || '1234';
        if (body.pin !== expectedPin) {
          return jsonResponse({ ok: false, error: 'PIN salah' }, 403);
        }
        await store.delete(CONFIG_KEY);
        return jsonResponse({ ok: true });
      }

      return jsonResponse({ ok: false, error: 'Unknown action' }, 400);
    }

    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Server error' }, 500);
  }
};
