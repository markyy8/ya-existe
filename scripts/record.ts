/** Records real API responses for the offline tests: `npm run record`. Keeps only fields the adapters read. */
import { writeFileSync } from 'node:fs';
import type { FetchJson } from '../src/core/http.ts';
import { createFetcher } from '../src/core/http.ts';
import type { SourceName } from '../src/core/types.ts';
import { adapters } from '../src/sources/index.ts';

const RUNS: [SourceName, string][] = [
  ['github', 'mercadona mcp'], ['github', 'renfe cli'], ['npm', 'mercadona mcp'],
  ['mcp-registry', 'train'], ['mcp-registry', 'supermarket'], ['skills', 'train tickets'],
  ['pypi', 'mercapy'], ['pypi', 'renfe-cli'],
];
// Drops people's emails and usernames as well as bulk.
const DROP = new Set(['publisher', 'maintainers', 'author', 'author_email', 'maintainer_email', 'owner', 'releases', 'icons', 'timings_ms']);
const live = createFetcher();
const out: Record<string, unknown> = {};
const recording: FetchJson = async (url, headers) => {
  const data = await live(url, headers);
  out[url] = data === undefined ? null : JSON.parse(JSON.stringify(data, (k, v) => {
    if (DROP.has(k) || (k.endsWith('_url') && k !== 'html_url')) return undefined;
    return k === 'description' && typeof v === 'string' ? v.slice(0, 300) : v;
  }));
  return data;
};
await Promise.all(RUNS.map(([s, q]) => adapters[s](q, recording)));
writeFileSync(new URL('../fixtures/responses.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`Recorded ${Object.keys(out).length} responses`);
