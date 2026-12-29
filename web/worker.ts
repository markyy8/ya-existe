/** The site on Cloudflare Workers. Same search as server.ts, with Cloudflare's translation and sentence models. */
import { createFetcher } from '../src/core/http.ts';
import { type Cutoffs, type IdeaResult, lookUp, type Models } from './idea.ts';

type Env = {
  AI: { run(model: string, input: unknown): Promise<unknown> };
  VISITS: { limit(o: { key: string }): Promise<{ success: boolean }> };
};
type Context = { waitUntil(p: Promise<unknown>): void };
type EdgeCache = { match(key: string): Promise<Response | undefined>; put(key: string, res: Response): Promise<void> };

const DAY = 86_400;
/** For bge-m3, set by reading the results of ten Spanish ideas. */
const CUTOFFS: Cutoffs = { related: 0.6, close: 0.72, brand: 0.52 };

const json = (status: number, body: unknown, maxAge = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });

const unit = (v: number[]) => {
  const size = Math.hypot(...v) || 1;
  return Float32Array.from(v, (x) => x / size);
};

export const cloudModels = (ai: Env['AI']): Models => ({
  translate: async () => async (text) => {
    const out = (await ai.run('@cf/meta/m2m100-1.2b', { text, source_lang: 'spanish', target_lang: 'english' })) as { translated_text?: string };
    // The model leaves "IA" as it is, which in English means nothing.
    return (out.translated_text || text).replace(/\bIA\b/g, 'AI');
  },
  embed: async () => async (texts) => {
    const out = (await ai.run('@cf/baai/bge-m3', { text: texts.map((t) => t.slice(0, 300)) })) as { data: number[][] };
    return out.data.map(unit);
  },
});

/** Each request gets its own fetcher; whole answers are cached at the edge instead. */
const noCache = { get: () => undefined, set: () => {} };

export default {
  async fetch(req: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(req.url);
    if (req.method !== 'GET') return json(405, { error: 'method' });
    if (url.pathname !== '/api/idea') return json(404, { error: 'not-found' });
    const idea = (url.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim();
    if (idea.length < 3 || idea.length > 200) return json(400, { error: 'length' });

    const cache = (globalThis as unknown as { caches: { default: EdgeCache } }).caches.default;
    const key = `${url.origin}/api/idea?q=${encodeURIComponent(idea.toLowerCase())}`;
    const known = await cache.match(key);
    if (known) return json(200, await known.json());

    const visitor = req.headers.get('cf-connecting-ip') ?? '';
    if (!(await env.VISITS.limit({ key: visitor })).success) return json(429, { error: 'too-many' });
    try {
      const result: IdeaResult = await lookUp(idea, createFetcher(noCache), cloudModels(env.AI), CUTOFFS);
      // A partial answer is worth showing once, not remembering.
      if (!result.incomplete.length) ctx.waitUntil(cache.put(key, json(200, result, DAY)));
      return json(200, result);
    } catch (e) {
      console.error((e as Error).message);
      return json(500, { error: 'failed' });
    }
  },
};
