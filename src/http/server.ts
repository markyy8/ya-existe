import { createServer, type Server } from 'node:http';
import { check, type Deps, findTool } from '../core/check.ts';
import type { Library } from '../library/index.ts';

const LOCAL = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

/** Read-only JSON API for scripts that cannot speak MCP. Meant for this machine only. */
export function createApi(deps: Deps & { library: Library }): Server {
  return createServer(async (req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    };
    // Without this, any website could reach the API by pointing its own domain at 127.0.0.1.
    if (!LOCAL.test(req.headers.host ?? '')) return send(403, { error: 'Local requests only' });
    if (req.method !== 'GET') return send(405, { error: 'Use GET' });
    const url = new URL(req.url ?? '/', 'http://localhost');
    const q = url.searchParams.get('q')?.trim() ?? '';
    const phrasings = url.searchParams.getAll('phrasing').slice(0, 5);
    const routes: Record<string, () => Promise<unknown>> = {
      '/check': () => check(q, { phrasings }, deps),
      '/find': () => findTool(q, { phrasings }, deps),
      '/blocks': () => deps.library.search(q),
    };
    const route = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : undefined;
    if (!route) return send(404, { error: 'Try /check?q=, /find?q= or /blocks?q=' });
    if (q.length < 3 || q.length > 2000) return send(400, { error: 'q is required (3 to 2000 characters)' });
    try {
      send(200, await route());
    } catch (e) {
      send(500, { error: (e as Error).message });
    }
  });
}
