import { DatabaseSync } from 'node:sqlite';
import { expect, test, vi } from 'vitest';
import { HttpCache } from '../src/core/cache.ts';
import { check } from '../src/core/check.ts';
import { createFetcher, type FetchJson } from '../src/core/http.ts';
import { planQueries } from '../src/core/plan.ts';
import { dedupe, freshness, quality, rank, waysFor } from '../src/core/score.ts';
import { clean } from '../src/core/text.ts';
import type { RawCandidate } from '../src/core/types.ts';
import { replay } from './fixtures.ts';

const raw = (over: Partial<RawCandidate>): RawCandidate => ({
  kinds: ['repo'], name: 'a/b', url: 'https://github.com/a/b', source: 'github', description: '', evidence: {}, ...over,
});

test('plan puts brand names first and asks the MCP registry word by word', () => {
  const p = planQueries('MCP server to search Mercadona products and build a shopping cart');
  expect(p.github).toContain('mercadona mcp');
  expect(p['mcp-registry'][0]).toBe('mercadona');
  expect(p['mcp-registry'].every((q) => !q.includes(' '))).toBe(true);
  expect(p.pypi).toContain('mercadona-mcp');
});

test("plan tries the caller's phrasings first", () => {
  expect(planQueries('book a train', ['renfe tickets']).github[0]).toBe('renfe tickets');
});

test('dedupe merges a package with its repo, but keeps monorepo packages apart', () => {
  const repoUrl = 'https://github.com/a/tool';
  const merged = dedupe([
    raw({ name: 'a/tool', url: repoUrl, repoUrl, evidence: { stars: 5, lastActivity: '2026-01-01' } }),
    raw({ name: 'tool', url: 'https://www.npmjs.com/package/tool', repoUrl, source: 'npm', install: 'npx -y tool', evidence: { weeklyDownloads: 9, lastActivity: '2026-02-01' } }),
    raw({ name: '@a/other', url: 'https://www.npmjs.com/package/@a/other', repoUrl, source: 'npm' }),
  ]);
  expect(merged).toHaveLength(2);
  expect(merged[0]).toMatchObject({
    install: 'npx -y tool', alsoAt: ['https://www.npmjs.com/package/tool'],
    evidence: { stars: 5, weeklyDownloads: 9, lastActivity: '2026-02-01' },
  });
});

test('scoring prefers on-topic over popular, and penalises archived and stale projects', () => {
  const [first] = rank(
    [
      raw({ name: 'big/framework', url: 'https://x/1', description: 'A cart library', evidence: { stars: 90_000 } }),
      raw({ name: 'me/mercadona-cart', url: 'https://x/2', evidence: { stars: 3 } }),
    ],
    'Fill a Mercadona cart',
  );
  expect(first!.name).toBe('me/mercadona-cart');
  expect(quality({ stars: 500, archived: true })).toBeLessThan(quality({ stars: 500 }));
  const now = Date.parse('2026-12-01');
  expect(freshness({ lastActivity: '2026-11-01' }, now)).toBe(1);
  expect(freshness({ lastActivity: '2020-01-01' }, now)).toBe(0.2);
});

test('clean removes control and invisible characters', () => {
  expect(clean('a\u0000b\u200bc\n d')).toBe('a b c d');
});

test('check still answers when a source is down, and says so', async () => {
  const r = await check('mercadona mcp', {}, {
    fetchJson: (url) => (url.includes('npmjs') ? Promise.reject(new Error('down')) : replay(url)),
  });
  expect(r.candidates.length).toBeGreaterThan(3);
  expect(r.warnings.join()).toMatch(/npm: results are incomplete/);
});

test('a slow source does not hold back the others', async () => {
  const fetchJson: FetchJson = (url) => (url.includes('npmjs') ? new Promise(() => {}) : replay(url));
  const r = await check('mercadona mcp', {}, { patience: 50, fetchJson });
  expect(r.candidates.length).toBeGreaterThan(3);
  expect(r.incomplete).toContain('npm');
});

test('ways depend on the licence and on being ready to use', () => {
  const repoUrl = 'https://github.com/a/b';
  expect(waysFor(raw({ repoUrl, install: 'npx b', evidence: { license: 'MIT' } }))).toEqual(['use', 'part', 'fork']);
  expect(waysFor(raw({ repoUrl }))).toEqual([]);
  const archived = raw({ repoUrl, install: 'npx b', evidence: { license: 'Apache-2.0', archived: true } });
  expect(waysFor(archived)).toEqual(['part', 'fork']);
});

const memoryCache = () => new HttpCache(new DatabaseSync(':memory:'));

test('fetcher caches answers, retries a 429, and stops asking once limited', async () => {
  const replies = [new Response('', { status: 429, headers: { 'retry-after': '0.01' } }), new Response('{"ok":1}')];
  const f = vi.fn(async () => replies.shift()!);
  const get = createFetcher(memoryCache(), f as unknown as typeof fetch);
  expect(await get('https://x.test/a')).toEqual({ ok: 1 });
  expect(await get('https://x.test/a')).toEqual({ ok: 1 });
  expect(f).toHaveBeenCalledTimes(2);

  const limited = vi.fn(async () => new Response('', { status: 429, headers: { 'retry-after': '600' } }));
  const get2 = createFetcher(memoryCache(), limited as unknown as typeof fetch);
  await expect(get2('https://y.test/a')).rejects.toThrow('rate limit');
  await expect(get2('https://y.test/b')).rejects.toThrow('rate limit');
  expect(limited).toHaveBeenCalledTimes(1);
});
