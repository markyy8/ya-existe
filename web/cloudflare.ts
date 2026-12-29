/** What the site gets from Cloudflare: translation, sentence vectors and a cache shared by all visitors. */
import bundledRetoX from '../community/retox.json' with { type: 'json' };
import bundledTools from '../community/tools.json' with { type: 'json' };
import { createFetcher, type FetchJson } from '../src/core/http.ts';
import type { VectorStore } from '../src/core/vectors.ts';
import { TOOLS_FILE } from '../src/sources/community.ts';
import { ownUrl } from '../src/sources/ownFile.ts';
import { NOTES_FILE } from '../src/sources/retoX.ts';
import { GITHUB_SEARCH, searchByGraphQL } from './github-graphql.ts';
import type { Models } from './idea.ts';

export type Ai = { run(model: string, input: unknown): Promise<unknown> };
type EdgeCache = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, res: Response): Promise<void>;
};

export const HOUR = 3_600;
export const DAY = 24 * HOUR;

export const edgeCache = () => (globalThis as unknown as { caches: { default: EdgeCache } }).caches.default;

const unit = (v: number[]) => {
  const size = Math.hypot(...v) || 1;
  return Float32Array.from(v, (x) => x / size);
};

/** The most texts bge-m3 takes in one call. */
const BATCH = 100;

export const cloudModels = (ai: Ai): Models => ({
  translate: async () => async (text) => {
    const input = { text, source_lang: 'spanish', target_lang: 'english' };
    const out = (await ai.run('@cf/meta/m2m100-1.2b', input)) as { translated_text?: string };
    return out.translated_text || text;
  },
  embed: async () => async (texts) => {
    const vectors: Float32Array[] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const text = texts.slice(i, i + BATCH).map((t) => t.slice(0, 300));
      const out = (await ai.run('@cf/baai/bge-m3', { text })) as { data: number[][] };
      vectors.push(...out.data.map(unit));
    }
    return vectors;
  },
});

/** Cloudflare's cache only takes addresses, so each key becomes one that nobody can visit. */
export const edgeVectors: VectorStore = {
  async get(key) {
    const known = await edgeCache().match(`https://cache.invalid/${encodeURIComponent(key)}`);
    return known && { body: await known.text() };
  },
  async set(key, status, body) {
    const saved = new Response(body, { status, headers: { 'cache-control': `max-age=${DAY}` } });
    await edgeCache().put(`https://cache.invalid/${encodeURIComponent(key)}`, saved);
  },
};

/** Somebody is looking at the page: better to say that a source is missing than to insist for long. */
const MAX_WAIT = 1_500;
const NO_CACHE = { get: () => undefined, set: () => {} };
/** Seconds to keep each answer. -1 is never: an error may be gone a moment later. */
const KEEP = { cacheEverything: true, cacheTtlByStatus: { '200-299': DAY, '404': HOUR, '400-403': -1, '405-599': -1 } };
/** Cloudflare never keeps answers to requests with a key, so the ones from GitHub are kept by hand. Only public repos. */
async function fromGithub(url: string, init?: RequestInit): Promise<Response> {
  const key = `https://cache.invalid/${encodeURIComponent(url)}`;
  const known = await edgeCache().match(key);
  if (known) return known;
  let res = await fetch(url, init);
  if (res.status === 403 || res.status === 429) {
    const other = await searchByGraphQL(url, init).catch(() => undefined);
    if (other) {
      await res.body?.cancel();
      res = other;
    }
  }
  if (!res.ok) return res;
  const body = await res.text();
  const headers = { 'cache-control': `max-age=${DAY}` };
  await edgeCache().put(key, new Response(body, { headers })).catch(() => {});
  return new Response(body);
}

const viaEdge = (url: string, init?: RequestInit) =>
  url.startsWith(GITHUB_SEARCH) ? fromGithub(url, init) : fetch(url, { ...init, cf: KEEP } as RequestInit);

/** There is no disk here, so the copies of our own lists travel inside the Worker. */
const BUNDLED = new Map<string, unknown>([[ownUrl(TOOLS_FILE), bundledTools], [ownUrl(NOTES_FILE), bundledRetoX]]);

/** Asks the catalogues through Cloudflare's cache, so visitors share the answers. */
export function edgeFetcher(): FetchJson {
  const get = createFetcher(NO_CACHE, viaEdge as typeof fetch, MAX_WAIT);
  return async (url, headers, read) => {
    if (!BUNDLED.has(url)) return get(url, headers, read);
    return (await get(url, headers, read).catch(() => undefined)) ?? BUNDLED.get(url);
  };
}
