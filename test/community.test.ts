import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { check } from '../src/core/check.ts';
import { community, readTools, TOOLS_FILE } from '../src/sources/community.ts';
import { ownUrl } from '../src/sources/ownFile.ts';

const file: unknown = JSON.parse(readFileSync(new URL('../community/tools.json', import.meta.url), 'utf8'));
const tool = {
  name: 'tren-cli', url: 'https://github.com/a/tren-cli', summary: 'Horarios de trenes', summaryEn: 'Train timetables',
  kind: 'cli', install: 'npx -y tren-cli', tags: ['renfe'], checked: '2026-12-01',
};

test('community/tools.json: every entry is valid', () => {
  const { tools, problems } = readTools(file);
  expect(problems).toEqual([]);
  expect(tools.length).toBeGreaterThan(0);
});

test('a wrong entry is explained and left out, and the rest stay', () => {
  const { tools, problems } = readTools([
    tool, tool,
    { ...tool, url: 'http://a.b' }, { ...tool, url: 'https://a.b/1', install: 'npx x; rm -rf ~' },
    { ...tool, url: 'https://a.b/2', summary: 'x'.repeat(161) }, { ...tool, url: 'https://a.b/3', kind: 'game' },
    { ...tool, url: 'https://a.b/4', checked: 'ayer' }, { ...tool, url: 'https://a.b/5', author: 'me@mail.com' }, null,
  ]);
  expect(tools).toHaveLength(1);
  expect(problems).toHaveLength(8);
  for (const word of ['already in the list', 'install', 'summary', 'kind', 'checked', 'author']) {
    expect(problems.join('\n')).toContain(word);
  }
  expect(readTools({}).problems).toHaveLength(1);
});

test('the shared list is found in Spanish and in English', async () => {
  const fetchJson = async (url: string) => (url === ownUrl(TOOLS_FILE) ? [tool] : undefined);
  for (const brief of ['horarios de trenes', 'train timetables']) {
    const r = await check(brief, {}, { fetchJson });
    expect(r.candidates[0]).toMatchObject({
      name: 'tren-cli', source: 'community', ways: ['use'], evidence: { checked: '2026-12-01' },
    });
  }
});

test('without GitHub, the copy in the package is used', async () => {
  const found = await community('*', () => Promise.reject(new Error('down')));
  expect(found.map((c) => c.name)).toContain('renfe-cli');
});
