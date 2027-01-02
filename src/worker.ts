interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  DB: D1Database;
}

const ALLOWED_COLORS = new Set(['#fef08a', '#bbf7d0', '#fed7aa', '#bae6fd']);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/notes') {
      if (request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, text, color, created_at FROM notes ORDER BY id ASC LIMIT 60'
        ).all<{ id: number; text: string; color: string; created_at: string }>();
        return json({ notes: results ?? [] });
      }

      if (request.method === 'POST') {
        let body: { text?: unknown; color?: unknown };
        try {
          body = await request.json();
        } catch {
          return json({ error: 'Invalid JSON' }, 400);
        }
        const text = typeof body.text === 'string' ? body.text.trim().slice(0, 90) : '';
        if (!text) return json({ error: 'Note text is required' }, 400);
        const rawColor = typeof body.color === 'string' ? body.color : '#fef08a';
        const color = ALLOWED_COLORS.has(rawColor) ? rawColor : '#fef08a';

        const res = await env.DB.prepare(
          'INSERT INTO notes (text, color) VALUES (?, ?) RETURNING id, text, color, created_at'
        )
          .bind(text, color)
          .first<{ id: number; text: string; color: string; created_at: string }>();

        return json({ note: res }, 201);
      }

      return json({ error: 'Method not allowed' }, 405);
    }

    if (url.pathname === '/api/telemetry' && request.method === 'GET') {
      const cf = (request as Request & { cf?: { colo?: string; country?: string; city?: string } }).cf;
      const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM notes').first<{ count: number }>();
      return json({
        colo: cf?.colo ?? 'EDGE',
        country: cf?.country ?? 'GLOBAL',
        city: cf?.city ?? '',
        noteCount: Number(countRow?.count ?? 0),
        runtime: 'Cloudflare Workers',
        timestamp: new Date().toISOString(),
      });
    }

    return env.ASSETS.fetch(request);
  },
};
