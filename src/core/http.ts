import { HttpCache } from './cache.ts';

export type Cache = Pick<HttpCache, 'get' | 'set'>;

export class SourceError extends Error {}

/**
 * Fetches JSON; undefined means "not found". Adapters take this so tests can replay fixtures.
 * `read` turns a page that is not plain JSON into the data worth keeping. Only its result is cached.
 */
export type FetchJson = (url: string, headers?: Headers, read?: Read) => Promise<unknown>;
type Headers = Record<string, string>;
type Read = (body: string) => unknown;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const PER_HOST = 4;
/** npm's search limit is tight and trips on bursts. */
const HOST_LIMITS: Record<string, number> = { 'registry.npmjs.org': 2 };

export function createFetcher(cache: Cache = new HttpCache(), doFetch: typeof fetch = (...a) => fetch(...a), maxWait = 5_000): FetchJson {
  const active = new Map<string, number>();
  const waiting = new Map<string, (() => void)[]>();
  const blocked = new Map<string, string>();
  const inflight = new Map<string, Promise<unknown>>();

  async function slot<T>(host: string, run: () => Promise<T>): Promise<T> {
    if ((active.get(host) ?? 0) >= (HOST_LIMITS[host] ?? PER_HOST)) {
      await new Promise<void>((r) => waiting.set(host, [...(waiting.get(host) ?? []), r]));
    } else active.set(host, (active.get(host) ?? 0) + 1);
    try {
      return await run();
    } finally {
      const next = waiting.get(host)?.shift();
      if (next) next();
      else active.set(host, (active.get(host) ?? 1) - 1);
    }
  }

  async function load(url: string, host: string, headers: Headers, read?: Read): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      const stop = blocked.get(host);
      if (stop) throw new SourceError(stop);
      let res: Response;
      try {
        res = await doFetch(url, {
          headers: { 'user-agent': 'ya-existe/0.2', accept: read ? '*/*' : 'application/json', ...headers },
          signal: AbortSignal.timeout(12_000),
        });
      } catch (e) {
        if (attempt < 1) continue;
        throw new SourceError(`${host} unreachable (${(e as Error).name})`);
      }
      if (res.ok || res.status === 404) {
        const body = await res.text();
        const parsed = res.ok ? parse(body, host, read) : undefined;
        cache.set(url, res.status, read && res.ok ? JSON.stringify(parsed) : body);
        return parsed;
      }
      // An unread body keeps the connection busy, and Cloudflare allows six at a time.
      await res.body?.cancel().catch(() => {});
      const limited = res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')));
      if (limited || res.status >= 500) {
        const reset = limited ? Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now() + 1000 : 0;
        const after = Number(res.headers.get('retry-after')) * 1000 || (reset > 0 ? reset : (maxWait / 10) * 2 ** attempt);
        if (attempt < 3 && after <= maxWait) {
          await sleep(after);
          continue;
        }
        if (limited) {
          const hint = host === 'api.github.com' && !process.env.GITHUB_TOKEN ? '; set GITHUB_TOKEN to raise the limit' : '';
          const msg = `${host} rate limit reached${hint}`;
          blocked.set(host, msg);
          setTimeout(() => blocked.delete(host), 60_000).unref?.();
          throw new SourceError(msg);
        }
      }
      throw new SourceError(`${host} answered ${res.status}`);
    }
  }

  return (url, headers = {}, read) => {
    const hit = cache.get(url);
    if (hit) return Promise.resolve(hit.status === 404 ? undefined : JSON.parse(hit.body));
    let p = inflight.get(url);
    if (!p) {
      const host = new URL(url).host;
      p = slot(host, () => load(url, host, headers, read)).finally(() => inflight.delete(url));
      inflight.set(url, p);
    }
    return p;
  };
}

function parse(body: string, host: string, read: Read = JSON.parse): unknown {
  try {
    return read(body);
  } catch {
    throw new SourceError(`${host} sent something in a format we do not know`);
  }
}
