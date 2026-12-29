/** The site on Cloudflare Workers. Same search as server.ts, with Cloudflare's translation and sentence models. */
import type { Deps } from '../src/core/check.ts';
import { type Ai, cloudModels, DAY, edgeCache, edgeFetcher, edgeVectors, HOUR } from './cloudflare.ts';
import { lookUp, questionKey, readQuestion } from './idea.ts';
import { CORS, handleMcp } from './mcp.ts';
import type { Cutoffs } from './order.ts';
import { needsTranslation, translateIdea } from './translate.ts';

type Env = { AI: Ai; VISITS: { limit(o: { key: string }): Promise<{ success: boolean }> } };
type Context = { waitUntil(p: Promise<unknown>): void };

/** For bge-m3, set by reading the results of ten Spanish ideas. */
const CUTOFFS: Cutoffs = { related: 0.6, close: 0.72, brand: 0.52 };

/** Longest wait for one question to a catalogue, in milliseconds. */
const PATIENCE = 5_000;

const json = (status: number, body: unknown, maxAge = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });

function searchDeps(env: Env): Deps {
  const models = cloudModels(env.AI);
  return {
    fetchJson: edgeFetcher(),
    patience: PATIENCE,
    meaning: async () => ({ embed: await models.embed(), model: 'cloud', store: edgeVectors }),
    // Agents may send the brief in Spanish only, and most catalogues are in English.
    translate: async (text) => (needsTranslation(text) ? translateIdea(text, await models.translate()) : undefined),
  };
}

async function answerIdea(url: URL, env: Env, ctx: Context, allowed: () => Promise<boolean>): Promise<Response> {
  const question = readQuestion(url);
  if (!question) return json(400, { error: 'length' });

  const cache = edgeCache();
  // Change the version when the answer gets new fields, or old answers live on for a day.
  const key = `${url.origin}/api/idea?v=6&${questionKey(question)}`;
  const known = await cache.match(key);
  if (known) return json(200, await known.json());

  if (!(await allowed())) return json(429, { error: 'too-many' });
  try {
    const result = await lookUp(question, searchDeps(env), cloudModels(env.AI), CUTOFFS);
    // A partial answer is worth showing once, not remembering.
    if (!result.incomplete.length && !result.degraded) ctx.waitUntil(cache.put(key, json(200, result, result.retoX ? DAY : HOUR)));
    return json(200, result);
  } catch (e) {
    console.error((e as Error).message);
    return json(500, { error: 'failed' });
  }
}

export default {
  async fetch(req: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(req.url);
    const visitor = req.headers.get('cf-connecting-ip') ?? '';
    const allowed = async () => (await env.VISITS.limit({ key: visitor })).success;

    if (url.pathname === '/mcp') {
      return handleMcp(req, searchDeps(env), allowed).catch((e: Error) => {
        console.error(e.message);
        return json(500, { jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
      });
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (req.method !== 'GET') return json(405, { error: 'method' });
    if (url.pathname !== '/api/idea') return json(404, { error: 'not-found' });
    return answerIdea(url, env, ctx, allowed);
  },
};
