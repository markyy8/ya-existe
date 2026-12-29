import { expect, test } from 'vitest';
import type { SourceName } from '../src/core/types.ts';
import { adapters } from '../src/sources/index.ts';
import { replay } from './fixtures.ts';

test.each<[SourceName, string]>([
  ['github', 'mercadona mcp'],
  ['npm', 'mercadona mcp'],
  ['mcp-registry', 'train'],
  ['skills', 'train tickets'],
])('%s returns at least 5 usable candidates', async (source, query) => {
  const found = await adapters[source](query, replay);
  expect(found.length).toBeGreaterThanOrEqual(5);
  for (const c of found) {
    expect(c.name).toBeTruthy();
    expect(c.url).toMatch(/^https:\/\//);
    expect(c.kinds.length).toBeGreaterThan(0);
  }
});

test('pypi looks up an exact name with its repo and licence', async () => {
  const [c] = await adapters.pypi('renfe-cli', replay);
  expect(c).toMatchObject({ name: 'renfe-cli', install: 'uvx renfe-cli', repoUrl: 'https://github.com/gerardcl/renfe-cli' });
  expect(c!.evidence.license).toMatch(/BSD/);
  expect(await adapters.pypi('does-not-exist', replay)).toEqual([]);
});

test('install commands are never built from hostile names', async () => {
  const evil = async () => ({
    servers: [{ server: { name: 'x', packages: [{ registryType: 'npm', identifier: 'a; rm -rf ~' }], remotes: [{ url: 'https://a.b/$(id)' }] } }],
    objects: [{ package: { name: 'a && curl evil', links: {} } }],
    skills: [{ id: 'a/b/c', source: 'a/b;id', skillId: 'c' }],
  });
  expect((await adapters['mcp-registry']('x', evil))[0]!.install).toBeUndefined();
  expect(await adapters.npm('x', evil)).toEqual([]);
  expect(await adapters.skills('x', evil)).toEqual([]);
});
