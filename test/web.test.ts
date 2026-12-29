import type { AddressInfo } from 'node:net';
import { afterEach, expect, test } from 'vitest';
import type { FetchJson } from '../src/core/http.ts';
import { lookUp, type Models } from '../web/idea.ts';
import { createSite, type SiteOptions } from '../web/server.ts';
import { needsTranslation } from '../web/translate.ts';

const repo = (name: string, description: string) => ({
  full_name: name, name, html_url: `https://github.com/${name}`, description, stargazers_count: 5, pushed_at: '2026-12-01T00:00:00Z',
});
const github: FetchJson = async (url) =>
  url.includes('api.github.com') ? { items: [repo('a/split', 'Split expenses with friends'), repo('b/friends', 'Split friends quiz')] } : undefined;
/** Meaning stand-in: anything about expenses points one way, the rest the other. */
const models: Models = {
  translate: async () => async () => 'split expenses between friends',
  embed: async () => async (texts) => texts.map((t) => Float32Array.from(/expenses|gastos/i.test(t) ? [1, 0] : [0, 1])),
};
const broken: Models = { translate: () => Promise.reject(new Error('x')), embed: () => Promise.reject(new Error('x')) };

test('a Spanish idea finds English projects and drops the ones that only share words', async () => {
  const r = await lookUp('dividir gastos entre amigos', github, models);
  expect(r.english).toBe('split expenses between friends');
  expect(r.matches.map((m) => m.name)).toEqual(['a/split']);
  expect(r.matches[0]).toMatchObject({ close: true, use: 'learn', stars: 5 });
});

test('without local models it still answers by keywords', async () => {
  const r = await lookUp('split expenses friends', github, broken);
  expect(r.matches[0]!.name).toBe('a/split');
});

test('a source that fails is reported as incomplete', async () => {
  const r = await lookUp('dividir gastos', async () => { throw new Error('down'); }, models);
  expect(r.matches).toEqual([]);
  expect(r.incomplete).toContain('github');
});

test('only non-English ideas are translated', () => {
  expect(needsTranslation('gestor gastos')).toBe(true);
  expect(needsTranslation('a tool to split bills with friends')).toBe(false);
});

let close = () => {};
afterEach(() => close());
async function start(over: Partial<SiteOptions> = {}) {
  const site = createSite({ fetchJson: github, models, ...over });
  await new Promise<void>((r) => site.listen(0, '127.0.0.1', r));
  close = () => site.close();
  const base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
  return (path: string, headers = {}) => fetch(base + path, { headers });
}

test('site serves the page and nothing outside its list', async () => {
  const get = await start();
  const page = await get('/');
  expect(page.status).toBe(200);
  expect(page.headers.get('content-security-policy')).toContain("default-src 'none'");
  for (const path of ['/server.ts', '/..%2fserver.ts', '/constructor']) expect((await get(path)).status).toBe(404);
  expect((await get('/api/idea?q=a')).status).toBe(400);
  expect((await get(`/api/idea?q=${'a'.repeat(201)}`)).status).toBe(400);
});

test('site limits each visitor, but repeated ideas are free', async () => {
  const get = await start({ perMinute: 2 });
  const codes = [];
  for (const q of ['gastos uno', 'gastos uno', 'gastos dos', 'gastos tres']) codes.push((await get(`/api/idea?q=${q}`)).status);
  expect(codes).toEqual([200, 200, 200, 429]);
  // Without a trusted proxy the header is just something the visitor typed.
  expect((await get('/api/idea?q=gastos cuatro', { 'x-forwarded-for': '9.9.9.9' })).status).toBe(429);
});
